from fastapi import APIRouter, HTTPException, Form
from ollama import chat
from ollama import ChatResponse
from typing import List, Dict
import json
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from routers.upload import pdf_contexts
from pipeline import pdfToMarkdown

UPLOAD_DIR = "backend/uploads"

router = APIRouter(
    prefix="/flashcards",
    tags=["flashcards"],
)

# Store flashcards per session (in production, use database)
flashcard_storage: Dict[str, List[Dict]] = {}


@router.post("/generate")
async def generate_flashcards(
    session_id: str = Form(...),
    num_cards: int = Form(default=10),
    topic: str = Form(default="")
):
    """
    Generate flashcards from PDF content using LLM.
    
    - session_id: Session identifier (PDF filename)
    - num_cards: Number of flashcards to generate (default: 10)
    - topic: Optional topic to focus on
    """
    
    # Get PDF content from session
    # Get PDF content from session
    if session_id not in pdf_contexts:
        # Try to recover from file
        text_file_path = os.path.join(UPLOAD_DIR, f"{session_id}.txt")
        pdf_file_path = os.path.join(UPLOAD_DIR, session_id)
        
        if os.path.exists(text_file_path):
            print(f"Recovering PDF text from {text_file_path}")
            with open(text_file_path, "r", encoding="utf-8") as f:
                pdf_contexts[session_id] = f.read()
        elif os.path.exists(pdf_file_path):
            print(f"Reprocessing PDF {pdf_file_path}")
            try:
                pdf_text = pdfToMarkdown(pdf_file_path)
                pdf_contexts[session_id] = pdf_text
                # Save for future
                with open(text_file_path, "w", encoding="utf-8") as f:
                    f.write(pdf_text)
            except Exception as e:
                print(f"Failed to reprocess PDF: {e}")
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to process PDF: {str(e)}"
                )
        else:
            raise HTTPException(
                status_code=404,
                detail="No PDF found for this session. Please upload a PDF first."
            )
    
    pdf_text = pdf_contexts[session_id]
    
    # Truncate PDF text if too long (to avoid token limits)
    max_chars = 15000
    if len(pdf_text) > max_chars:
        pdf_text = pdf_text[:max_chars] + "..."
    
    # Build prompt for flashcard generation
    topic_instruction = f"\nFocus specifically on: {topic}" if topic else ""
    
    prompt = f"""Based on the following PDF content, generate exactly {num_cards} flashcards for studying.{topic_instruction}

PDF Content:
{pdf_text}

Generate flashcards in this exact JSON format (return ONLY the JSON array, no other text):
[
  {{"question": "What is...", "answer": "..."}},
  {{"question": "Explain...", "answer": "..."}}
]

Requirements:
- Generate exactly {num_cards} flashcards
- Focus on key concepts, definitions, and important facts
- Make questions clear and specific
- Make answers concise but complete
- Return ONLY valid JSON, no markdown formatting or extra text
"""
    
    try:
        # Get flashcards from LLM
        response: ChatResponse = chat(
            model='gemma:7b',
            messages=[
                {
                    'role': 'user',
                    'content': prompt
                }
            ]
        )
        
        # Parse JSON response
        response_text = response.message.content.strip()
        
        # Remove markdown code blocks if present
        if response_text.startswith('```'):
            lines = response_text.split('\n')
            response_text = '\n'.join(lines[1:-1]) if len(lines) > 2 else response_text
            response_text = response_text.replace('```json', '').replace('```', '').strip()
        
        flashcards = json.loads(response_text)
        
        # Add IDs and metadata to flashcards
        for i, card in enumerate(flashcards):
            card['id'] = f"{session_id}_{i}"
            card['needsReview'] = False
            card['timesReviewed'] = 0
            card['lastReviewed'] = None
        
        # Store flashcards
        flashcard_storage[session_id] = flashcards
        
        return {
            "success": True,
            "flashcards": flashcards,
            "count": len(flashcards)
        }
        
    except json.JSONDecodeError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to parse flashcards from LLM response. Please try again."
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate flashcards: {str(e)}"
        )


@router.get("/{session_id}")
async def get_flashcards(session_id: str):
    """
    Retrieve flashcards for a session.
    
    - session_id: Session identifier
    """
    
    if session_id not in flashcard_storage:
        return {
            "success": True,
            "flashcards": [],
            "count": 0
        }
    
    return {
        "success": True,
        "flashcards": flashcard_storage[session_id],
        "count": len(flashcard_storage[session_id])
    }


@router.post("/update")
async def update_flashcard(
    session_id: str = Form(...),
    card_id: str = Form(...),
    needs_review: bool = Form(...)
):
    """
    Update flashcard review status.
    
    - session_id: Session identifier
    - card_id: Flashcard ID
    - needs_review: Whether the card needs review
    """
    
    if session_id not in flashcard_storage:
        raise HTTPException(
            status_code=404,
            detail="No flashcards found for this session"
        )
    
    # Find and update the flashcard
    for card in flashcard_storage[session_id]:
        if card['id'] == card_id:
            card['needsReview'] = needs_review
            card['timesReviewed'] += 1
            from datetime import datetime
            card['lastReviewed'] = datetime.utcnow().isoformat()
            
            return {
                "success": True,
                "message": "Flashcard updated"
            }
    
    raise HTTPException(
        status_code=404,
        detail="Flashcard not found"
    )
