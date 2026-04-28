from fastapi import APIRouter, HTTPException

from db.database import get_connection
from services import catalog_service

router = APIRouter()


@router.get("/courses")
async def list_courses():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM courses ORDER BY created_at DESC")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


@router.post("/courses/lookup")
async def lookup_course(payload: dict):
    course_code = (payload.get("course_code") or "").strip()
    if not course_code:
        raise HTTPException(status_code=400, detail="course_code is required")
    data = await catalog_service.lookup_course(course_code)
    return data


@router.post("/courses")
async def create_course(payload: dict):
    name = (payload.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Course name is required")

    course_code = (payload.get("course_code") or "").strip() or None
    description = (payload.get("description") or "").strip() or None
    credits = (payload.get("credits") or "").strip() or None

    # If code provided but no description yet, attempt a live lookup
    if course_code and not description:
        try:
            fetched = await catalog_service.lookup_course(course_code)
            description = fetched.get("description") or None
            credits = fetched.get("credits") or None
        except Exception:
            pass

    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO courses (name, course_code, description, credits) VALUES (?, ?, ?, ?)",
            (name, course_code, description, credits),
        )
        conn.commit()
        course_id = cur.lastrowid
    except Exception as e:
        conn.close()
        if "UNIQUE" in str(e):
            raise HTTPException(status_code=409, detail="Course already exists")
        raise HTTPException(status_code=500, detail=str(e))
    conn.close()

    return {
        "id": course_id,
        "name": name,
        "course_code": course_code,
        "description": description,
        "credits": credits,
    }


@router.delete("/courses/{course_id}")
async def delete_course(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT id FROM courses WHERE id = ?", (course_id,))
    if not cur.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")
    cur.execute("DELETE FROM courses WHERE id = ?", (course_id,))
    conn.commit()
    conn.close()
    return {"deleted": course_id}


@router.get("/courses/{course_id}/context")
async def get_course_context(course_id: int):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT name, course_code, description, credits FROM courses WHERE id = ?",
        (course_id,),
    )
    row = cur.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Course not found")
    return dict(row)


@router.get("/exams")
async def list_exams(course_id: int = None):
    conn = get_connection()
    cur = conn.cursor()
    if course_id:
        cur.execute(
            "SELECT id, course_id, title, pdf_filename, created_at FROM exams "
            "WHERE course_id = ? AND (type IS NULL OR type = 'exam') ORDER BY created_at DESC",
            (course_id,),
        )
    else:
        cur.execute(
            "SELECT id, course_id, title, pdf_filename, created_at FROM exams "
            "WHERE type IS NULL OR type = 'exam' ORDER BY created_at DESC"
        )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows
