from datetime import date
from fastapi import APIRouter, HTTPException

from services import ollama_service, chroma_service
from db.database import get_connection

router = APIRouter()


@router.post("/schedule/generate")
async def generate_schedule(payload: dict):
    course_id = payload.get("course_id")
    exam_date = (payload.get("exam_date") or "").strip()
    hours_per_day = max(1, min(8, int(payload.get("hours_per_day", 4))))

    if not course_id or not exam_date:
        raise HTTPException(status_code=400, detail="course_id and exam_date are required")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT name FROM courses WHERE id = ?", (course_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")
    course_name = row["name"]

    cur.execute(
        "SELECT topic, COUNT(*) as cnt FROM wrong_answers "
        "WHERE course_id = ? AND topic IS NOT NULL "
        "GROUP BY topic ORDER BY cnt DESC LIMIT 5",
        (course_id,),
    )
    weak_rows = cur.fetchall()
    conn.close()

    docs = chroma_service.get_by_course("lectures", course_name)
    topics = " ".join(d["content"][:150] for d in docs[:8]) if docs else "General course content"
    weak_topics = ", ".join(r["topic"] for r in weak_rows) if weak_rows else "None identified yet"

    try:
        result = ollama_service.generate_schedule(
            topics=topics,
            weak_topics=weak_topics,
            exam_date=exam_date,
            hours_per_day=hours_per_day,
            today=date.today().isoformat(),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return result
