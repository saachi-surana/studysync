import sqlite3
import json
import os
from pathlib import Path

DB_PATH = Path.home() / ".studysync" / "studysync.db"


def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript("""
        CREATE TABLE IF NOT EXISTS wrong_answers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
            question TEXT,
            correct_answer TEXT,
            user_answer TEXT,
            topic TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS lectures (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            audio_filename TEXT,
            transcript TEXT,
            notes TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS exams (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            pdf_filename TEXT,
            content TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS cheatsheets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
            content TEXT,
            generated_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS quiz_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
            questions TEXT,
            score REAL,
            completed_at TEXT DEFAULT (datetime('now'))
        );
    """)

    conn.commit()

    # Migration: add type column to exams table for distinguishing practice exams
    try:
        cur.execute("ALTER TABLE exams ADD COLUMN type TEXT DEFAULT 'exam'")
        conn.commit()
    except Exception:
        pass  # Column already exists

    # Migration: add UW catalog columns to courses table
    for col_def in [
        "course_code TEXT",
        "description TEXT",
        "credits TEXT",
    ]:
        try:
            cur.execute(f"ALTER TABLE courses ADD COLUMN {col_def}")
            conn.commit()
        except Exception:
            pass  # Column already exists

    conn.close()
    print("Database initialized at", DB_PATH)
