from fastapi import APIRouter, HTTPException
from db.database import get_connection

router = APIRouter()


@router.get("/courses")
async def list_courses():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM courses ORDER BY created_at DESC")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


@router.post("/courses")
async def create_course(payload: dict):
    name = (payload.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Course name is required")
    conn = get_connection()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO courses (name) VALUES (?)", (name,))
        conn.commit()
        course_id = cur.lastrowid
    except Exception as e:
        conn.close()
        if "UNIQUE" in str(e):
            raise HTTPException(status_code=409, detail="Course already exists")
        raise HTTPException(status_code=500, detail=str(e))
    conn.close()
    return {"id": course_id, "name": name}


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
