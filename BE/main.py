from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import PyPDF2
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
import io
import re
import os
from dotenv import load_dotenv

load_dotenv()

API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", 5000))

app = FastAPI(title="PDF Highlighter API", version="1.0.0")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic models for request/response validation
class MatchResult(BaseModel):
    page_number: int
    snippet: str
    full_match: str
    confidence: float
    position: int


class FindRelatedResponse(BaseModel):
    success: bool
    results: List[MatchResult]
    total_matches: int


class UploadResponse(BaseModel):
    success: bool
    pages: int
    message: str


class ErrorResponse(BaseModel):
    error: str


class HealthResponse(BaseModel):
    status: str


def extract_text_with_positions(pdf_file):
    """Extract text from PDF with page numbers and positions"""
    pdf_reader = PyPDF2.PdfReader(pdf_file)
    pages_data = []

    for page_num in range(len(pdf_reader.pages)):
        page = pdf_reader.pages[page_num]
        text = page.extract_text()

        # Split into sentences/chunks for better matching
        sentences = re.split(r'(?<=[.!?])\s+', text)

        pages_data.append({
            'page_number': page_num + 1,
            'full_text': text,
            'sentences': sentences
        })

    return pages_data


def find_related_text(query, pages_data, top_k=10):
    """Find related text using TF-IDF and cosine similarity"""

    # Prepare all text chunks
    all_chunks = []
    chunk_metadata = []

    for page_data in pages_data:
        for sentence in page_data['sentences']:
            if sentence.strip() and len(sentence.strip()) > 10:  # Filter out very short sentences
                all_chunks.append(sentence)
                chunk_metadata.append({
                    'page_number': page_data['page_number'],
                    'text': sentence,
                    'full_page_text': page_data['full_text']
                })

    if not all_chunks:
        return []

    # Add query to corpus for vectorization
    corpus = [query] + all_chunks

    # TF-IDF Vectorization
    vectorizer = TfidfVectorizer(
        stop_words='english',
        ngram_range=(1, 2),
        max_features=1000
    )

    try:
        tfidf_matrix = vectorizer.fit_transform(corpus)
    except:
        return []

    # Calculate cosine similarity
    query_vector = tfidf_matrix[0:1]
    doc_vectors = tfidf_matrix[1:]

    similarities = cosine_similarity(query_vector, doc_vectors)[0]

    # Get top matches
    top_indices = np.argsort(similarities)[::-1][:top_k]

    results = []
    for idx in top_indices:
        score = similarities[idx]
        if score > 0.1:  # Minimum threshold
            metadata = chunk_metadata[idx]

            # Find position in full page text
            full_text = metadata['full_page_text']
            match_text = metadata['text'].strip()
            position = full_text.find(match_text)

            # Create snippet with context
            snippet = match_text[:150] + '...' if len(match_text) > 150 else match_text

            results.append({
                'page_number': metadata['page_number'],
                'snippet': snippet,
                'full_match': match_text,
                'confidence': float(score),
                'position': position if position != -1 else 0
            })

    return results


@app.post('/api/upload', response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...)):
    """Handle PDF upload and validate"""

    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="File must be a PDF")

    try:
        # Read PDF
        contents = await file.read()
        pdf_file = io.BytesIO(contents)

        # Extract text with positions
        pages_data = extract_text_with_positions(pdf_file)

        return UploadResponse(
            success=True,
            pages=len(pages_data),
            message="PDF uploaded successfully"
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing PDF: {str(e)}")


@app.post('/api/find-related-multipart', response_model=FindRelatedResponse)
async def find_related_multipart(
        file: UploadFile = File(...),
        query: str = Form(...)
):
    """Find related text in PDF using multipart form data"""

    if not query or query.strip() == "":
        raise HTTPException(status_code=400, detail="Query text is required")

    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="File must be a PDF")

    try:
        # Read PDF
        contents = await file.read()
        pdf_file = io.BytesIO(contents)

        # Extract text
        pages_data = extract_text_with_positions(pdf_file)

        # Find related text
        results = find_related_text(query, pages_data)

        # Convert to Pydantic models
        match_results = [
            MatchResult(
                page_number=r['page_number'],
                snippet=r['snippet'],
                full_match=r['full_match'],
                confidence=r['confidence'],
                position=r['position']
            )
            for r in results
        ]

        return FindRelatedResponse(
            success=True,
            results=match_results,
            total_matches=len(match_results)
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error finding related text: {str(e)}")


@app.get('/health', response_model=HealthResponse)
async def health():
    """Health check endpoint"""
    return HealthResponse(status="healthy")


@app.get('/')
async def root():
    """Root endpoint with API information"""
    return {
        "name": "PDF Highlighter API",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "health": "/health",
            "upload": "/api/upload",
            "find_related": "/api/find-related-multipart",
            "docs": "/docs"
        }
    }


if __name__ == '__main__':
    import uvicorn
    uvicorn.run("main:app", host=API_HOST, port=API_PORT, reload=True)