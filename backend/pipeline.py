#Imports
import os
import re
import hashlib
from ollama import chat
from ollama import ChatResponse
from marker.converters.pdf import PdfConverter
from marker.models import create_model_dict
from marker.output import text_from_rendered
from marker.converters.ocr import OCRConverter
from  langchain_text_splitters  import MarkdownTextSplitter
from sentence_transformers import SentenceTransformer
from client import chroma_client


def pdfToMarkdown(file_path: str):
    """ This function uses Marker to transform the pdf documents to markdown"""
    converter = PdfConverter(artifact_dict=create_model_dict(),)
    rendered = converter(file_path)
    text, _, images = text_from_rendered(rendered)
    return text

def chunking(text : str):
    """ chunking the markdown result and make it into different parts to make it easier to feed to LLM later"""
    splitter = MarkdownTextSplitter(
                chunk_size=1000,
                chunk_overlap=150,)
    chunks = splitter.create_documents([text])
    return chunks

def chunksSummarizer(chunks):
    """ Getting a summary version of each chunk to avoid causing an overhead to the LLM """
    summaries = []
    for i, chunk in enumerate(chunks, start=1):
        response: ChatResponse = chat(model='gemma:7b', messages=[
                {
                    'role': 'user',
                    'content': f"""
                            You are a smart AI assistant, you will be provided with a text and your task is to summarize it.
                            - text: {chunk}
                                """,
                },
            ])
        summaries.append(response['message']['content'])
    return summaries

def retrivalStuff(summaries, collection_name):
    """ This would take care of storing everything in the vectorized database """
    try:
        collection = chroma_client.get_collection(name=collection_name)
    except:
        collection = chroma_client.create_collection(name=collection_name)
    model = SentenceTransformer('all-MiniLM-L6-v2')
    embeddings = model.encode(summaries)
    collection.add(
        ids=[f"id{i}" for i in range(len(summaries))],
        documents=summaries,
        embeddings=embeddings
    )
    return collection