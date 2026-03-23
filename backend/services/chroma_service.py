import chromadb
from chromadb.config import Settings
from pathlib import Path
from typing import Optional
import uuid

def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200) -> list[str]:
    """Splits text into chunks with a specified overlap to preserve context."""
    chunks = []
    start = 0
    text_length = len(text)
    
    while start < text_length:
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap # Slide forward, leaving some overlap
        
    return chunks

CHROMA_PATH = Path.home() / ".studysync" / "chroma"

_client = None


def get_client():
    global _client
    if _client is None:
        CHROMA_PATH.mkdir(parents=True, exist_ok=True)
        _client = chromadb.PersistentClient(path=str(CHROMA_PATH))
    return _client


def _collection(name: str):
    return get_client().get_or_create_collection(name)


# ---------------------------------------------------------------------------
# Lectures
# ---------------------------------------------------------------------------

def add_lecture(
    content: str,
    course_name: str,
    lecture_title: str,
    lecture_id: int,
    date: Optional[str] = None,
):
    col = _collection("lectures")
    
    # 1. Chop the cleaned text into chunks
    chunks = chunk_text(content, chunk_size=1000, overlap=200)
    
    # 2. Prepare our lists for ChromaDB
    ids = []
    documents = []
    metadatas = []
    
    # 3. Loop through the chunks and assign them unique IDs
    for i, chunk in enumerate(chunks):
        ids.append(f"lecture_{lecture_id}_part_{i}")
        documents.append(chunk)
        metadatas.append({
            "course": course_name,
            "title": lecture_title,
            "lecture_id": str(lecture_id),
            "chunk_index": i, # Track which part of the lecture this is
            "date": date or "",
            "type": "lecture",
        })
        
    # 4. Upsert them all at once!
    col.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
    )


# ---------------------------------------------------------------------------
# Exams
# ---------------------------------------------------------------------------

def add_exam(
    content: str,
    course_name: str,
    exam_title: str,
    exam_id: int,
    date: Optional[str] = None,
):
    col = _collection("exams")
    
    # 1. Chop the cleaned text into chunks
    chunks = chunk_text(content, chunk_size=1000, overlap=200)
    
    ids = []
    documents = []
    metadatas = []
    
    # 2. Loop through the chunks and assign them unique IDs
    for i, chunk in enumerate(chunks):
        ids.append(f"exam_{exam_id}_part_{i}")
        documents.append(chunk)
        metadatas.append({
            "course": course_name,
            "title": exam_title,
            "exam_id": str(exam_id),
            "chunk_index": i, 
            "date": date or "",
            "type": "exam",
        })
        
    # 3. Upsert them all at once
    col.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
    )


# ---------------------------------------------------------------------------
# Cheatsheets
# ---------------------------------------------------------------------------

def add_cheatsheet(
    content: str,
    course_name: str,
    cheatsheet_id: int,
    date: Optional[str] = None,
):
    col = _collection("cheatsheets")
    
    # 1. Chop the cleaned text into chunks
    chunks = chunk_text(content, chunk_size=1000, overlap=200)
    
    ids = []
    documents = []
    metadatas = []
    
    # 2. Loop through the chunks and assign them unique IDs
    for i, chunk in enumerate(chunks):
        ids.append(f"cheatsheet_{cheatsheet_id}_part_{i}")
        documents.append(chunk)
        metadatas.append({
            "course": course_name,
            "cheatsheet_id": str(cheatsheet_id),
            "chunk_index": i, 
            "date": date or "",
            "type": "cheatsheet",
        })
        
    # 3. Upsert them all at once
    col.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
    )


# ---------------------------------------------------------------------------
# Search
# ---------------------------------------------------------------------------

def search_similar(query: str, collection_name: str, course_name: Optional[str] = None, n_results: int = 5) -> list:
    col = _collection(collection_name)
    count = col.count()
    if count == 0:
        return []

    where = {"course": course_name} if course_name else None
    kwargs = {
        "query_texts": [query],
        "n_results": min(n_results, count),
    }
    if where:
        kwargs["where"] = where

    results = col.query(**kwargs)
    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    return [{"content": d, "metadata": m} for d, m in zip(docs, metas)]


def get_by_course(collection_name: str, course_name: str) -> list:
    col = _collection(collection_name)
    if col.count() == 0:
        return []
    results = col.get(where={"course": course_name})
    docs = results.get("documents", [])
    metas = results.get("metadatas", [])
    return [{"content": d, "metadata": m} for d, m in zip(docs, metas)]


def list_all(collection_name: str) -> list:
    col = _collection(collection_name)
    if col.count() == 0:
        return []
    results = col.get()
    docs = results.get("documents", [])
    metas = results.get("metadatas", [])
    return [{"content": d, "metadata": m} for d, m in zip(docs, metas)]
