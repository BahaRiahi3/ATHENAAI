from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
import os
import uuid
from datetime import datetime
import sys
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from pipeline import pdfToMarkdown

router = APIRouter(
    prefix="/upload",
    tags=["upload"],
)

# Directory to store uploaded files
UPLOAD_DIR = "backend/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# File size limit: 10MB
MAX_FILE_SIZE = 10 * 1024 * 1024

# Store PDF text per session (in production, use database)
pdf_contexts = {}

# Import conversation history from chat router
from .chat import conversation_history


@router.post("/pdf")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Upload a PDF file to the server.
    
    - Validates file type (PDF only)
    - Validates file size (max 10MB)
    - Saves file with unique filename
    - Processes PDF to extract text using Marker
    - Initializes chat context with PDF content
    - Returns file metadata and extracted text
    """
    
    # Validate file type
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed"
        )
    
    # Read file content to check size
    contents = await file.read()
    file_size = len(contents)
    
    # Validate file size
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File size exceeds maximum limit of {MAX_FILE_SIZE / (1024 * 1024)}MB"
        )
    
    # Generate unique filename
    file_extension = os.path.splitext(file.filename)[1]
    unique_filename = f"{uuid.uuid4()}{file_extension}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    # Save file
    with open(file_path, "wb") as f:
        f.write(contents)
    
    # Process PDF to extract text
    pdf_processed = False
    try:
        pdf_text = pdfToMarkdown(file_path)
        # Store PDF text with unique filename as session ID
        pdf_contexts[unique_filename] = pdf_text
        
        # Initialize conversation history with PDF context
        conversation_history[unique_filename] = [
            {
                'role': 'user',
                'content': f"""This is the text uploaded by the user which they wish to understand: {pdf_text}

You will be given questions and your task is to answer them based on this context."""
            }
        ]
        
        # Save extracted text to file for persistence
        text_file_path = os.path.join(UPLOAD_DIR, f"{unique_filename}.txt")
        with open(text_file_path, "w", encoding="utf-8") as f:
            f.write(pdf_text)
            
        pdf_processed = True
        
    except Exception as e:
        # If processing fails, still return success but note the error
        pdf_text = None
        print(f"PDF processing error: {str(e)}")
    
    # Return file metadata
    return JSONResponse(
        status_code=200,
        content={
            "success": True,
            "filename": unique_filename,
            "original_filename": file.filename,
            "size": file_size,
            "uploaded_at": datetime.utcnow().isoformat(),
            "message": "File uploaded successfully",
            "pdf_processed": pdf_processed,
            "session_id": unique_filename  # Use filename as session ID
        }
    )
