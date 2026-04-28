import json
from fastapi import APIRouter, BackgroundTasks, HTTPException
from services import ollama_service
from db.database import get_connection

router = APIRouter()


def _save_wrong_answer(course_id: int, question: str, user_answer: str, correct_answer: str):
    topic = ollama_service.extract_topic(question)
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO wrong_answers (course_id, question, correct_answer, user_answer, topic) VALUES (?, ?, ?, ?, ?)",
        (course_id, question, correct_answer, user_answer, topic),
    )
    conn.commit()
    conn.close()


@router.post("/quiz/generate")
async def generate_quiz(payload: dict):
    course_id = payload.get("course_id")
    count = int(payload.get("count", 10))
    exam_style = payload.get("exam_style", "mixed")
    topic = payload.get("topic") or None  # optional topic focus

    if not course_id:
        raise HTTPException(status_code=400, detail="course_id is required")
    if count not in (5, 10, 15, 20):
        count = 10

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT title, notes FROM lectures WHERE course_id = ? AND notes IS NOT NULL",
        (course_id,),
    )
    rows = cur.fetchall()
    conn.close()

    if not rows:
        raise HTTPException(
            status_code=400,
            detail="No lecture notes found for this course. Generate notes first.",
        )

    notes_list = []
    for r in rows:
        try:
            notes = json.loads(r["notes"]) if r["notes"] else {}
        except Exception:
            notes = {}
        notes_list.append({"title": r["title"], "notes": notes})

    try:
        questions = ollama_service.generate_questions(
            notes=notes_list,
            exam_style=exam_style,
            count=count,
            topic=topic,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if not questions:
        raise HTTPException(
            status_code=500,
            detail="Failed to generate questions. Try again or check Ollama is running.",
        )

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO quiz_sessions (course_id, questions) VALUES (?, ?)",
        (course_id, json.dumps(questions)),
    )
    session_id = cur.lastrowid
    conn.commit()
    conn.close()

    return {"session_id": session_id, "questions": questions, "count": len(questions)}


@router.post("/quiz/check")
async def check_answer(payload: dict, background_tasks: BackgroundTasks):
    question = payload.get("question", "")
    user_answer = payload.get("user_answer", "")
    correct_answer = payload.get("correct_answer", "")
    explanation = payload.get("explanation", "")
    course_id = payload.get("course_id")  # optional — for wrong-answer tracking

    if not question or not user_answer or not correct_answer:
        raise HTTPException(status_code=400, detail="question, user_answer, and correct_answer are required")

    try:
        result = ollama_service.check_answer(
            question=question,
            user_answer=user_answer,
            correct_answer=correct_answer,
            explanation=explanation,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if not result.get("is_correct") and course_id:
        background_tasks.add_task(_save_wrong_answer, course_id, question, user_answer, correct_answer)

    return result


@router.post("/quiz/complete")
async def complete_quiz(payload: dict):
    session_id = payload.get("session_id")
    score = payload.get("score")

    if not session_id or score is None:
        raise HTTPException(status_code=400, detail="session_id and score are required")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "UPDATE quiz_sessions SET score = ?, completed_at = datetime('now') WHERE id = ?",
        (score, session_id),
    )
    conn.commit()
    conn.close()
    return {"session_id": session_id, "score": score}


@router.get("/quiz/history/{course_id}")
async def quiz_history(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, course_id, score, completed_at FROM quiz_sessions WHERE course_id = ? ORDER BY completed_at DESC",
        (course_id,),
    )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows
