# StudySync

A local AI study assistant that transcribes lectures, generates structured notes, builds cheatsheets, and quizzes you — all running 100% on your machine. No API keys, no cloud, no costs.

---

## What It Does

| Feature | How it works |
|---|---|
| **Lecture Transcription** | Upload audio/video → Whisper transcribes it locally |
| **Structured Notes** | Raw transcript → Llama 3.2 extracts key concepts, definitions, formulas, examples |
| **Smart Cheatsheet** | Cross-references lecture notes + past exam PDFs → prioritized, high-yield cheatsheet |
| **Practice Quiz** | Generates multiple-choice questions in your exam style, gives personalized feedback |

---

## Setup

### 1. Install Prerequisites

**Ollama** (runs the LLM locally):
```bash
# macOS / Linux
curl -fsSL https://ollama.com/install.sh | sh

# Windows: download from https://ollama.com
```

**ffmpeg** (for video audio extraction):
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install ffmpeg

# Windows: download from https://ffmpeg.org/download.html
```

**Docker & Docker Compose**:
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) includes Docker Compose

---

### 2. Pull the LLM

```bash
ollama pull llama3.2
```

This downloads the Llama 3.2 3B model (~2GB). It runs fast on CPU and great on Apple Silicon / NVIDIA GPUs.

---

### 3. Start Ollama

```bash
ollama serve
```

Leave this running in a terminal. Ollama listens on `http://localhost:11434`.

---

### 4. Run StudySync

```bash
git clone <this-repo>
cd studysync
docker-compose up --build
```

First build takes a few minutes (installs Python deps, Whisper, ChromaDB, Node packages).

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:8000
- **API Docs:** http://localhost:8000/docs

---

## How to Use

### Lectures Tab
1. Create a course in the left sidebar
2. Drag and drop an audio or video file (mp3, mp4, m4a, wav, ogg, mkv, mov, avi)
3. Wait for transcription (~1-2 min for a 1hr lecture on base model)
4. StudySync auto-generates structured notes with key concepts, definitions, formulas, examples

### Cheatsheet Tab
1. Upload past exam PDFs (optional but recommended — helps identify what's tested)
2. Click **Generate Cheatsheet**
3. StudySync cross-references all your lectures and exams to build a prioritized cheatsheet
4. Copy to clipboard or download as markdown

### Quiz Tab
1. Select number of questions (5, 10, 15, or 20)
2. Click **Generate Quiz**
3. Answer multiple choice questions one at a time
4. Get personalized AI feedback after each answer
5. See your score breakdown at the end

---

## Tech Stack

| Tool | Why |
|---|---|
| **FastAPI** | Fast async Python API, auto-generates OpenAPI docs, great for file uploads |
| **OpenAI Whisper** | Best-in-class open-source speech recognition, runs locally, no API key needed |
| **Ollama + Llama 3.2** | Run LLMs locally with a simple HTTP API; Llama 3.2 3B is fast and capable enough for note-taking and question generation |
| **ChromaDB** | Embedded vector database — no separate process, persists to disk, enables semantic search across notes |
| **SQLite** | Zero-config relational DB for structured data (courses, lectures, quiz history) |
| **pypdf** | Pure Python PDF text extraction, no Java required |
| **React + Vite** | Fast frontend dev with HMR; Vite proxies API calls to backend |
| **Tailwind CSS** | Utility-first CSS — rapid UI development without fighting a design system |
| **Docker Compose** | One command to run frontend + backend together |

---

## Data Storage

All data lives in `~/.studysync/` on your machine (mounted as a Docker volume):

```
~/.studysync/
├── studysync.db      # SQLite database
├── chroma/           # ChromaDB vector store
├── audio/            # Uploaded audio/video files
└── pdfs/             # Uploaded exam PDFs
```

---

## Configuration

To use a different Ollama model, set the `DEFAULT_MODEL` in `backend/services/ollama_service.py`.

Recommended alternatives:
- `llama3.2` — default, good balance (3B params, ~2GB)
- `llama3.1:8b` — smarter, slower (~5GB)
- `mistral` — fast and good at instruction following
- `phi3` — very fast on CPU

---

## Troubleshooting

**"Cannot connect to Ollama"**
- Make sure `ollama serve` is running
- On Linux, you may need to set `OLLAMA_HOST=0.0.0.0` so Docker can reach it

**Transcription is slow**
- Switch to `tiny` model in `whisper_service.py` for speed, `medium`/`large` for accuracy
- Whisper runs on CPU by default; if you have a GPU, torch will use it automatically

**"No lecture notes found" when generating quiz**
- You must first transcribe a lecture AND generate notes before quizzing

**ChromaDB errors on startup**
- Delete `~/.studysync/chroma/` and restart — ChromaDB will recreate it
