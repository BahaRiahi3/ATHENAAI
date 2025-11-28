from fastapi import APIRouter, HTTPException, Form
from ollama import chat
from ollama import ChatResponse
from typing import List, Dict
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from search import search_web

router = APIRouter(
    prefix="/chat",
    tags=["chat"],
)

# Store conversation history per session (in production, use database or Redis)
conversation_history: Dict[str, List[Dict]] = {}


@router.post("/ask")
async def ask_question(
    user_query: str = Form(...), 
    session_id: str = Form(default="default"),
    enable_search: bool = Form(default=True)
):
    """
    Ask a question about the uploaded PDF with optional web search enhancement.
    
    - user_query: The question to ask
    - session_id: Session identifier to maintain conversation history
    - enable_search: Whether to perform web search (default: True)
    """
    
    if not user_query or not user_query.strip():
        raise HTTPException(
            status_code=400,
            detail="Query cannot be empty"
        )
    
    # Initialize session history if not exists
    if session_id not in conversation_history:
        conversation_history[session_id] = []
    
    # Perform web search for supplementary context (if enabled)
    search_results = []
    if enable_search:
        search_results = search_web(user_query, max_results=3)
    
    # Build search context if results found
    search_context = ""
    if search_results:
        search_snippets = "\n\n".join([
            f"Web Source: {r['title']}\n{r['snippet']}"
            for r in search_results
        ])
        search_context = f"\n\nSupplementary web search results (use only if relevant to enhance your answer):\n{search_snippets}"
    
    # Add user query with optional search context to history
    query_message = {
        'role': 'user',
        'content': user_query + search_context
    }
    conversation_history[session_id].append(query_message)
    
    try:
        # Get response from Ollama
        response: ChatResponse = chat(
            model='gemma:7b',
            messages=conversation_history[session_id]
        )
        
        # Add assistant response to history
        assistant_message = {
            'role': 'assistant',
            'content': response.message.content
        }
        conversation_history[session_id].append(assistant_message)
        
        return {
            "success": True,
            "answer": response.message.content,
            "session_id": session_id,
            "sources_used": len(search_results) > 0
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get response from LLM: {str(e)}"
        )


@router.post("/process-pdf")
async def process_pdf_context(pdf_text: str = Form(...), session_id: str = Form(default="default")):
    """
    Process PDF text and add it to the conversation context.
    
    - pdf_text: The extracted text from the PDF
    - session_id: Session identifier
    """
    
    if not pdf_text or not pdf_text.strip():
        raise HTTPException(
            status_code=400,
            detail="PDF text cannot be empty"
        )
    
    # Initialize or reset session history with PDF context
    conversation_history[session_id] = [
        {
            'role': 'user',
            'content': f"""This is the text uploaded by the user which they wish to understand: {pdf_text}

You will be given questions and your task is to answer them based on this context."""
        }
    ]
    
    return {
        "success": True,
        "message": "PDF context added to conversation",
        "session_id": session_id
    }
