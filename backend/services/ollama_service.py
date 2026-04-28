import requests
import json
from typing import Optional

OLLAMA_BASE_URL = "http://host.docker.internal:11434"
DEFAULT_MODEL = "llama3.2"


def ping_ollama() -> bool:
    try:
        r = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        return r.status_code == 200
    except Exception:
        return False


def _chat(prompt: str, model: str = DEFAULT_MODEL, system: Optional[str] = None, options: Optional[dict] = None) -> str:
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": model,
        "messages": messages,
        "stream": False,
    }
    if options:
        payload["options"] = options

    try:
        r = requests.post(
            f"{OLLAMA_BASE_URL}/api/chat",
            json=payload,
            timeout=300,
        )
        r.raise_for_status()
        data = r.json()
        return data["message"]["content"].strip()
    except requests.exceptions.ConnectionError:
        raise RuntimeError(
            "Cannot connect to Ollama. Make sure Ollama is running: `ollama serve`"
        )
    except Exception as e:
        raise RuntimeError(f"Ollama request failed: {e}")


def generate_notes(transcript: str, model: str = DEFAULT_MODEL) -> dict:
    system = (
        "You are an expert academic note-taker. "
        "Given a lecture transcript, produce structured study notes. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""Convert this lecture transcript into structured notes.

Return a JSON object with these exact keys:
{{
  "key_concepts": ["concept 1", "concept 2", ...],
  "definitions": [{{"term": "...", "definition": "..."}}],
  "formulas": [{{"name": "...", "formula": "...", "description": "..."}}],
  "important_examples": ["example 1", "example 2", ...],
  "things_to_review": ["topic 1", "topic 2", ...]
}}

Transcript:
{transcript[:8000]}
"""
    raw = _chat(prompt, model=model, system=system)

    # Strip markdown fences if model adds them
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip().rstrip("```").strip()

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Return a safe fallback so the API doesn't 500
        return {
            "key_concepts": [],
            "definitions": [],
            "formulas": [],
            "important_examples": [],
            "things_to_review": [],
            "raw": raw,
            "parse_error": "Could not parse JSON from model output.",
        }


def generate_cheatsheet(
    notes: list,
    exams: list,
    max_items: int = 30,
    course_context: str = "",
    model: str = DEFAULT_MODEL,
) -> str:
    notes_text = "\n\n".join(
        f"--- Lecture: {n.get('title', 'Untitled')} ---\n{json.dumps(n.get('notes', {}), indent=2)}"
        for n in notes
    )
    exams_text = "\n\n".join(
        f"--- Exam: {e.get('title', 'Untitled')} ---\n{e.get('content', '')[:2000]}"
        for e in exams
    )

    context_block = f"{course_context}\n\n" if course_context else ""

    system = (
        "You are an expert study coach. "
        "Create exhaustive, information-dense cheatsheets that leave nothing out."
    )
    prompt = f"""{context_block}Create a cheatsheet based on the lecture notes and past exam content below.

Generate an extremely dense, comprehensive cheatsheet that fills 4 pages (two double-sided pages). Include every formula, definition, concept, algorithm, and example from the lecture notes and past exams. Use compact formatting — abbreviations, symbols, bullet points, and tables wherever possible to maximize information density. Do not summarize — include everything.

LECTURE NOTES:
{notes_text[:6000]}

PAST EXAM CONTENT:
{exams_text[:3000]}

Generate the cheatsheet now:
"""
    return _chat(
        prompt,
        model=model,
        system=system,
        options={"num_predict": 4000, "num_ctx": 8192},
    )


def generate_questions(
    notes: list,
    exam_style: str = "mixed",
    count: int = 10,
    topic: Optional[str] = None,
    model: str = DEFAULT_MODEL,
) -> list:
    notes_text = "\n\n".join(
        f"--- {n.get('title', 'Untitled')} ---\n{json.dumps(n.get('notes', {}), indent=2)}"
        for n in notes
    )
    topic_line = f"Focus ONLY on questions about: {topic}." if topic else f"Exam style: {exam_style}"

    system = (
        "You are an expert exam question writer. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""Generate {count} multiple-choice practice questions based on these lecture notes.

{topic_line}

Return a JSON array of objects with this exact structure:
[
  {{
    "question": "Question text here?",
    "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
    "correct": "A",
    "explanation": "Explanation of why A is correct and why the others are wrong."
  }}
]

Rules:
- Each question must have exactly 4 options labeled A, B, C, D
- The "correct" field is just the letter: "A", "B", "C", or "D"
- Questions should test understanding, not just memorization
- Vary difficulty: ~30% easy, ~50% medium, ~20% hard

LECTURE NOTES:
{notes_text[:6000]}

Generate {count} questions now:
"""
    raw = _chat(prompt, model=model, system=system)

    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip().rstrip("```").strip()

    try:
        questions = json.loads(raw)
        # Validate structure
        validated = []
        for q in questions:
            if all(k in q for k in ("question", "options", "correct", "explanation")):
                validated.append(q)
        return validated
    except json.JSONDecodeError:
        return []


def generate_practice_questions(
    exam_content: str,
    count: int = 10,
    course_context: str = "",
    model: str = DEFAULT_MODEL,
) -> list:
    context_block = f"{course_context}\n\n" if course_context else ""
    system = (
        "You are a professor creating practice exam questions. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""{context_block}You are a professor. Analyze this exam and generate {count} NEW practice questions in the exact same style, format, and difficulty level as the questions in this exam. Cover the same topics. Return ONLY a JSON array with objects containing: question (string), options (array of 4 strings), correct (index 0-3), explanation (string). Return nothing else.

EXAM CONTENT:
{exam_content[:7000]}

Generate {count} practice questions now:
"""
    raw = _chat(prompt, model=model, system=system, options={"num_predict": 3000, "num_ctx": 8192})

    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip().rstrip("```").strip()

    try:
        questions = json.loads(raw)
        validated = []
        for q in questions:
            if all(k in q for k in ("question", "options", "correct", "explanation")):
                if isinstance(q["options"], list) and len(q["options"]) == 4:
                    if isinstance(q["correct"], int) and 0 <= q["correct"] <= 3:
                        validated.append(q)
        return validated
    except json.JSONDecodeError:
        return []


def check_answer(
    question: str,
    user_answer: str,
    correct_answer: str,
    explanation: str = "",
    model: str = DEFAULT_MODEL,
) -> dict:
    system = (
        "You are a helpful tutor giving feedback on a student's quiz answer. "
        "Always respond with valid JSON only."
    )
    prompt = f"""A student answered a quiz question. Evaluate their response.

Question: {question}
Correct answer: {correct_answer}
Student's answer: {user_answer}
Official explanation: {explanation}

Return JSON:
{{
  "is_correct": true or false,
  "feedback": "Personalized feedback for the student (2-3 sentences). If wrong, explain the concept clearly.",
  "tip": "One sentence study tip related to this topic."
}}
"""
    raw = _chat(prompt, model=model, system=system)
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip().rstrip("```").strip()

    try:
        result = json.loads(raw)
        # Normalize is_correct to bool
        result["is_correct"] = bool(result.get("is_correct", False))
        return result
    except json.JSONDecodeError:
        is_correct = user_answer.strip().upper() == correct_answer.strip().upper()
        return {
            "is_correct": is_correct,
            "feedback": explanation or ("Correct!" if is_correct else f"The correct answer is {correct_answer}."),
            "tip": "",
        }


def _strip_fences(raw: str) -> str:
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return raw.strip().rstrip("```").strip()


def analyze_gaps(lectures_text: str, exams_text: str, model: str = DEFAULT_MODEL) -> dict:
    system = (
        "You are an expert academic coach. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""Here are the lecture notes:
{lectures_text[:5000]}

Here are the past exams:
{exams_text[:3000]}

Analyze which topics appear heavily in lectures but rarely on exams, and which topics appear on exams but have little lecture coverage.

Return JSON:
{{
  "over_covered": [{{"topic": "...", "lecture_mentions": "...", "exam_mentions": "...", "recommendation": "..."}}],
  "under_covered": [{{"topic": "...", "lecture_mentions": "...", "exam_mentions": "...", "recommendation": "..."}}],
  "high_priority": [{{"topic": "...", "reason": "..."}}]
}}
"""
    raw = _strip_fences(_chat(prompt, model=model, system=system, options={"num_predict": 2000}))
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"over_covered": [], "under_covered": [], "high_priority": [], "parse_error": True}


def explain_concept(concept: str, context: str, model: str = DEFAULT_MODEL) -> dict:
    system = (
        "You are an expert tutor. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""Explain '{concept}' in three ways based on this course context:
{context[:4000]}

Return JSON:
{{
  "technical": "Technical explanation using precise course terminology",
  "simple_analogy": "A simple real-world analogy anyone can understand",
  "concrete_example": "A specific concrete example from the course material",
  "one_line_summary": "One sentence plain-English summary"
}}
"""
    raw = _strip_fences(_chat(prompt, model=model, system=system, options={"num_predict": 1500}))
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"technical": "", "simple_analogy": "", "concrete_example": "", "one_line_summary": "", "parse_error": True}


def generate_schedule(
    topics: str,
    weak_topics: str,
    exam_date: str,
    hours_per_day: int,
    today: str,
    model: str = DEFAULT_MODEL,
) -> dict:
    system = (
        "You are an expert study coach. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    prompt = f"""Given these course topics: {topics[:2000]}

Weak areas from quiz history: {weak_topics}
Today: {today}. Exam date: {exam_date}. Study hours per day: {hours_per_day}.

Generate a day-by-day study schedule from today until the exam.

Return JSON:
{{
  "days": [
    {{
      "date": "YYYY-MM-DD",
      "focus_topic": "Main topic for the day",
      "tasks": ["Task 1", "Task 2", "Task 3"],
      "hours": {hours_per_day},
      "priority": "high"
    }}
  ],
  "total_days": 7,
  "weak_areas_flagged": ["topic1", "topic2"]
}}

Use "high" priority for weak areas and the day before the exam, "medium" for exam-heavy topics, "low" for review.
"""
    raw = _strip_fences(_chat(prompt, model=model, system=system, options={"num_predict": 3000, "num_ctx": 4096}))
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"days": [], "total_days": 0, "weak_areas_flagged": [], "parse_error": True}


def extract_topic(question: str, model: str = DEFAULT_MODEL) -> str:
    """Return a 2-4 word topic label for a quiz question."""
    system = "Respond with ONLY 2-4 words. No punctuation, no explanation."
    prompt = f"What is the main academic topic? Question: {question[:300]}"
    try:
        raw = _chat(prompt, model=model, system=system, options={"num_predict": 15})
        return raw.strip()[:60] or "General"
    except Exception:
        return "General"


def analyze_wrong_answers(answers: list, model: str = DEFAULT_MODEL) -> dict:
    system = (
        "You are a tutor identifying student weak areas. "
        "Always respond with valid JSON only — no markdown fences, no extra text."
    )
    answers_text = "\n".join(
        f"- Q: {a.get('question', '')[:120]} | Topic: {a.get('topic') or 'Unknown'}"
        for a in answers[:30]
    )
    prompt = f"""Based on these wrong answers from a student:

{answers_text}

Identify the top 3 weak topics and give specific actionable advice for each.

Return JSON:
{{
  "weak_topics": [
    {{"topic": "...", "count": 3, "advice": "What to review and how to improve..."}}
  ]
}}
"""
    raw = _strip_fences(_chat(prompt, model=model, system=system, options={"num_predict": 1000}))
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"weak_topics": [], "parse_error": True}
