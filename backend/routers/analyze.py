from fastapi import APIRouter, HTTPException

from services import ollama_service, chroma_service
from db.database import get_connection

router = APIRouter()


@router.post("/analyze/gaps")
async def analyze_gaps(payload: dict):
    course_id = payload.get("course_id")
    if not course_id:
        raise HTTPException(status_code=400, detail="course_id is required")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT name FROM courses WHERE id = ?", (course_id,))
    row = cur.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Course not found")

    course_name = row["name"]
    lecture_docs = chroma_service.get_by_course("lectures", course_name)
    exam_docs = chroma_service.get_by_course("exams", course_name)

    if not lecture_docs:
        raise HTTPException(status_code=400, detail="No lecture content found. Add and transcribe lectures first.")

    lectures_text = "\n\n".join(d["content"] for d in lecture_docs)
    exams_text = "\n\n".join(d["content"] for d in exam_docs) if exam_docs else "No past exams uploaded."

    try:
        result = ollama_service.analyze_gaps(lectures_text, exams_text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return result


@router.get("/wrong-answers/{course_id}")
async def get_wrong_answers(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, question, correct_answer, user_answer, topic, created_at "
        "FROM wrong_answers WHERE course_id = ? ORDER BY created_at DESC",
        (course_id,),
    )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()

    grouped: dict = {}
    for row in rows:
        topic = row["topic"] or "General"
        if topic not in grouped:
            grouped[topic] = {"topic": topic, "count": 0, "answers": []}
        grouped[topic]["count"] += 1
        grouped[topic]["answers"].append(row)

    return {"grouped": list(grouped.values()), "total": len(rows)}


@router.post("/wrong-answers/analyze")
async def analyze_wrong_answers(payload: dict):
    course_id = payload.get("course_id")
    if not course_id:
        raise HTTPException(status_code=400, detail="course_id is required")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT question, correct_answer, user_answer, topic FROM wrong_answers WHERE course_id = ?",
        (course_id,),
    )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()

    if not rows:
        return {"weak_topics": []}

    try:
        result = ollama_service.analyze_wrong_answers(rows)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return result
