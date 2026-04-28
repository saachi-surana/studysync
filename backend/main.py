from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from db.database import init_db
from services.ollama_service import ping_ollama
from routers import transcription, notes, cheatsheet, quiz, exams, analyze, explain, schedule

app = FastAPI(title="StudySync API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(transcription.router)
app.include_router(notes.router)
app.include_router(cheatsheet.router)
app.include_router(quiz.router)
app.include_router(exams.router)
app.include_router(analyze.router)
app.include_router(explain.router)
app.include_router(schedule.router)


@app.on_event("startup")
async def startup_event():
    print("=" * 60)
    print("  StudySync Backend Starting")
    print("=" * 60)

    init_db()

    if ping_ollama():
        print("✓ Ollama is running and reachable")
    else:
        print("✗ WARNING: Cannot connect to Ollama at http://host.docker.internal:11434")
        print("  Run: ollama serve")
        print("  Then: ollama pull llama3.2")
        print("  Note-generation, cheatsheet, and quiz features will fail until Ollama is running.")

    print("=" * 60)


@app.get("/health")
async def health():
    return {"status": "ok", "ollama": ping_ollama()}
