from pathlib import Path
from fastapi import APIRouter, BackgroundTasks, UploadFile, File, Form, HTTPException

from services import pdf_service, chroma_service, ollama_service, catalog_service
from db.database import get_connection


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

router = APIRouter()

PDF_DIR = Path.home() / ".studysync" / "pdfs"
PDF_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/exams/practice-upload")
async def upload_practice_exam(
    file: UploadFile = File(...),
    course_id: int = Form(...),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content_bytes = await file.read()
    try:
        text = pdf_service.extract_text_from_pdf(content_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF extraction failed: {e}")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT name FROM courses WHERE id = ?", (course_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")

    course_name = row["name"]
    exam_title = Path(file.filename).stem
    safe_name = f"{course_id}_practice_{file.filename}"
    dest = PDF_DIR / safe_name
    dest.write_bytes(content_bytes)

    cur.execute(
        "INSERT INTO exams (course_id, title, pdf_filename, content, type) VALUES (?, ?, ?, ?, ?)",
        (course_id, exam_title, safe_name, text, "practice_exam"),
    )
    exam_id = cur.lastrowid
    conn.commit()
    conn.close()

    chroma_service.add_exam(
        content=text,
        course_name=course_name,
        exam_title=exam_title,
        exam_id=exam_id,
    )

    return {"exam_id": exam_id, "title": exam_title}


@router.get("/exams/practice")
async def list_practice_exams(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, course_id, title, pdf_filename, created_at FROM exams "
        "WHERE course_id = ? AND type = 'practice_exam' ORDER BY created_at DESC",
        (course_id,),
    )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


@router.post("/exams/generate-practice-questions")
async def generate_practice_questions(payload: dict):
    exam_id = payload.get("exam_id")
    count = payload.get("count", 10)

    if not exam_id:
        raise HTTPException(status_code=400, detail="exam_id is required")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT content, title, course_id FROM exams WHERE id = ?", (exam_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Exam not found")

    # Fetch course context for better LLM prompting
    cur.execute(
        "SELECT name, description, credits FROM courses WHERE id = ?", (row["course_id"],)
    )
    course_row = cur.fetchone()
    conn.close()

    course_context = catalog_service.format_course_context(dict(course_row)) if course_row else ""

    try:
        questions = ollama_service.generate_practice_questions(
            row["content"], count, course_context=course_context
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if not questions:
        raise HTTPException(
            status_code=500,
            detail="Failed to generate questions. The model may have returned invalid JSON.",
        )

    return {"questions": questions, "count": len(questions)}


@router.post("/exams/check-answer")
async def check_practice_answer(payload: dict, background_tasks: BackgroundTasks):
    question = payload.get("question", "")
    options = payload.get("options", [])
    correct = payload.get("correct", 0)
    user_answer = payload.get("user_answer", 0)
    explanation = payload.get("explanation", "")
    course_id = payload.get("course_id")  # optional — for wrong-answer tracking

    correct_text = options[correct] if options and 0 <= correct < len(options) else ""
    user_text = options[user_answer] if options and 0 <= user_answer < len(options) else ""
    is_correct = int(user_answer) == int(correct)

    try:
        result = ollama_service.check_answer(
            question=question,
            user_answer=user_text,
            correct_answer=correct_text,
            explanation=explanation,
        )
        result["is_correct"] = is_correct
    except Exception:
        result = {
            "is_correct": is_correct,
            "feedback": explanation or ("Correct!" if is_correct else f"The correct answer was: {correct_text}"),
            "tip": "",
        }

    if not is_correct and course_id:
        background_tasks.add_task(_save_wrong_answer, course_id, question, user_text, correct_text)

    return result
