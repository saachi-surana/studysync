import os
import tempfile
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse

from services import whisper_service, ollama_service, chroma_service
from db.database import get_connection

router = APIRouter()

UPLOAD_DIR = Path.home() / ".studysync" / "audio"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = (
    whisper_service.SUPPORTED_AUDIO | whisper_service.SUPPORTED_VIDEO
)


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    course_id: int = Form(...),
    title: str = Form(None),
):
    suffix = Path(file.filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {suffix}. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    # Save uploaded file
    safe_name = f"{course_id}_{file.filename}"
    dest = UPLOAD_DIR / safe_name
    content = await file.read()
    dest.write_bytes(content)

    try:
        result = whisper_service.transcribe_file(str(dest))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {e}")

    transcript = result["text"]
    lecture_title = title or Path(file.filename).stem

    # Store in SQLite
    conn = get_connection()
    cur = conn.cursor()

    # Verify course exists
    cur.execute("SELECT name FROM courses WHERE id = ?", (course_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")

    course_name = row["name"]

    cur.execute(
        "INSERT INTO lectures (course_id, title, audio_filename, transcript) VALUES (?, ?, ?, ?)",
        (course_id, lecture_title, safe_name, transcript),
    )
    lecture_id = cur.lastrowid
    conn.commit()
    conn.close()

    # Store in ChromaDB
    chroma_service.add_lecture(
        content=transcript,
        course_name=course_name,
        lecture_title=lecture_title,
        lecture_id=lecture_id,
    )

    return {
        "lecture_id": lecture_id,
        "title": lecture_title,
        "transcript": transcript,
        "language": result.get("language", "en"),
        "segments": result.get("segments", []),
    }


@router.post("/transcribe/generate-notes")
async def generate_notes(payload: dict):
    transcript = payload.get("transcript", "")
    lecture_id = payload.get("lecture_id")

    if not transcript:
        raise HTTPException(status_code=400, detail="transcript is required")

    try:
        notes = ollama_service.generate_notes(transcript)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if lecture_id:
        import json
        conn = get_connection()
        cur = conn.cursor()
        cur.execute(
            "UPDATE lectures SET notes = ? WHERE id = ?",
            (json.dumps(notes), lecture_id),
        )
        conn.commit()

        # Also update ChromaDB with the full notes text
        cur.execute("SELECT course_id, title FROM lectures WHERE id = ?", (lecture_id,))
        row = cur.fetchone()
        if row:
            cur2 = conn.cursor()
            cur2.execute("SELECT name FROM courses WHERE id = ?", (row["course_id"],))
            c = cur2.fetchone()
            if c:
                note_text = transcript + "\n" + str(notes)
                chroma_service.add_lecture(
                    content=note_text,
                    course_name=c["name"],
                    lecture_title=row["title"],
                    lecture_id=lecture_id,
                )
        conn.close()

    return {"notes": notes}


@router.get("/lectures")
async def list_lectures(course_id: int = None):
    import json
    conn = get_connection()
    cur = conn.cursor()
    if course_id:
        cur.execute(
            "SELECT id, course_id, title, audio_filename, created_at FROM lectures WHERE course_id = ? ORDER BY created_at DESC",
            (course_id,),
        )
    else:
        cur.execute(
            "SELECT id, course_id, title, audio_filename, created_at FROM lectures ORDER BY created_at DESC"
        )
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


@router.get("/lectures/{lecture_id}")
async def get_lecture(lecture_id: int):
    import json
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM lectures WHERE id = ?", (lecture_id,))
    row = cur.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Lecture not found")
    data = dict(row)
    if data.get("notes"):
        try:
            data["notes"] = json.loads(data["notes"])
        except Exception:
            pass
    return data
