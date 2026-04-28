import json
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException

from services import ollama_service, pdf_service, chroma_service, catalog_service
from db.database import get_connection

router = APIRouter()

PDF_DIR = Path.home() / ".studysync" / "pdfs"
PDF_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/exams/upload")
async def upload_exam(
    file: UploadFile = File(...),
    course_id: int = Form(...),
    title: str = Form(None),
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
    exam_title = title or Path(file.filename).stem
    safe_name = f"{course_id}_{file.filename}"
    dest = PDF_DIR / safe_name
    dest.write_bytes(content_bytes)

    cur.execute(
        "INSERT INTO exams (course_id, title, pdf_filename, content) VALUES (?, ?, ?, ?)",
        (course_id, exam_title, safe_name, text),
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

    return {"exam_id": exam_id, "title": exam_title, "content_length": len(text)}


@router.post("/cheatsheet/generate")
async def generate_cheatsheet(payload: dict):
    course_id = payload.get("course_id")
    max_items = payload.get("max_items", 30)

    if not course_id:
        raise HTTPException(status_code=400, detail="course_id is required")

    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        "SELECT name, description, credits FROM courses WHERE id = ?", (course_id,)
    )
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")
    course_name = row["name"]
    course_context = catalog_service.format_course_context(dict(row))

    cur.execute(
        "SELECT title, notes FROM lectures WHERE course_id = ? AND notes IS NOT NULL",
        (course_id,),
    )
    lecture_rows = cur.fetchall()

    cur.execute(
        "SELECT title, content FROM exams WHERE course_id = ?",
        (course_id,),
    )
    exam_rows = cur.fetchall()
    conn.close()

    if not lecture_rows and not exam_rows:
        raise HTTPException(
            status_code=400,
            detail="No lecture notes or exam content found for this course. Upload and transcribe a lecture first.",
        )

    notes_list = []
    for r in lecture_rows:
        try:
            notes = json.loads(r["notes"]) if r["notes"] else {}
        except Exception:
            notes = {}
        notes_list.append({"title": r["title"], "notes": notes})

    exams_list = [{"title": r["title"], "content": r["content"]} for r in exam_rows]

    try:
        cheatsheet_md = ollama_service.generate_cheatsheet(
            notes=notes_list,
            exams=exams_list,
            max_items=max_items,
            course_context=course_context,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO cheatsheets (course_id, content) VALUES (?, ?)",
        (course_id, cheatsheet_md),
    )
    cs_id = cur.lastrowid
    conn.commit()
    conn.close()

    chroma_service.add_cheatsheet(
        content=cheatsheet_md,
        course_name=course_name,
        cheatsheet_id=cs_id,
    )

    return {"cheatsheet_id": cs_id, "content": cheatsheet_md}


@router.get("/cheatsheet/{course_id}")
async def get_cheatsheet(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT * FROM cheatsheets WHERE course_id = ? ORDER BY generated_at DESC LIMIT 1",
        (course_id,),
    )
    row = cur.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="No cheatsheet found for this course")
    return dict(row)
