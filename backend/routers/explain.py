from fastapi import APIRouter, HTTPException

from services import ollama_service, chroma_service
from db.database import get_connection

router = APIRouter()


@router.post("/explain")
async def explain_concept(payload: dict):
    concept = (payload.get("concept") or "").strip()
    course_id = payload.get("course_id")

    if not concept:
        raise HTTPException(status_code=400, detail="concept is required")

    context = ""
    if course_id:
        conn = get_connection()
        cur = conn.cursor()
        cur.execute("SELECT name FROM courses WHERE id = ?", (course_id,))
        row = cur.fetchone()
        conn.close()
        if row:
            docs = chroma_service.search_similar(concept, "lectures", course_name=row["name"], n_results=5)
            context = "\n\n".join(d["content"] for d in docs)

    try:
        result = ollama_service.explain_concept(concept, context)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return result
