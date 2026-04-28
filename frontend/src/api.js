const BASE = '/api'

async function request(method, path, body, isFormData = false) {
  const headers = isFormData ? {} : { 'Content-Type': 'application/json' }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }

  return res.json()
}

// Courses
export const getCourses = () => request('GET', '/courses')
export const createCourse = (name, course_code, description, credits) =>
  request('POST', '/courses', { name, course_code, description, credits })
export const deleteCourse = (id) => request('DELETE', `/courses/${id}`)
export const lookupCourse = (course_code) =>
  request('POST', '/courses/lookup', { course_code })
export const getCourseContext = (id) => request('GET', `/courses/${id}/context`)

// Lectures
export const getLectures = (course_id) =>
  request('GET', `/lectures${course_id ? `?course_id=${course_id}` : ''}`)
export const getLecture = (id) => request('GET', `/lectures/${id}`)

export const transcribeFile = (file, course_id, title) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('course_id', String(course_id))
  if (title) fd.append('title', title)
  return request('POST', '/transcribe', fd, true)
}

export const generateNotes = (transcript, lecture_id) =>
  request('POST', '/transcribe/generate-notes', { transcript, lecture_id })

// Exams
export const getExams = (course_id) =>
  request('GET', `/exams${course_id ? `?course_id=${course_id}` : ''}`)

export const uploadExam = (file, course_id, title) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('course_id', String(course_id))
  if (title) fd.append('title', title)
  return request('POST', '/exams/upload', fd, true)
}

// Practice Exams
export const uploadPracticeExam = (file, course_id) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('course_id', String(course_id))
  return request('POST', '/exams/practice-upload', fd, true)
}

export const getPracticeExams = (course_id) =>
  request('GET', `/exams/practice?course_id=${course_id}`)

export const generatePracticeQuestions = (exam_id, count = 10) =>
  request('POST', '/exams/generate-practice-questions', { exam_id, count })

export const checkPracticeAnswer = (question, options, correct, user_answer, explanation, course_id) =>
  request('POST', '/exams/check-answer', { question, options, correct, user_answer, explanation, course_id })

// Cheatsheet
export const generateCheatsheet = (course_id, max_items = 30) =>
  request('POST', '/cheatsheet/generate', { course_id, max_items })

export const getCheatsheet = (course_id) =>
  request('GET', `/cheatsheet/${course_id}`)

// Quiz
export const generateQuiz = (course_id, count = 10, topic = null) =>
  request('POST', '/quiz/generate', { course_id, count, topic })

export const checkAnswer = (question, user_answer, correct_answer, explanation, course_id) =>
  request('POST', '/quiz/check', { question, user_answer, correct_answer, explanation, course_id })

export const completeQuiz = (session_id, score) =>
  request('POST', '/quiz/complete', { session_id, score })

export const getQuizHistory = (course_id) =>
  request('GET', `/quiz/history/${course_id}`)

// Gap Analysis & Wrong Answers
export const analyzeGaps = (course_id) =>
  request('POST', '/analyze/gaps', { course_id })

export const getWrongAnswers = (course_id) =>
  request('GET', `/wrong-answers/${course_id}`)

export const analyzeWrongAnswers = (course_id) =>
  request('POST', '/wrong-answers/analyze', { course_id })

// Concept Explainer
export const explainConcept = (concept, course_id) =>
  request('POST', '/explain', { concept, course_id })

// Study Schedule
export const generateSchedule = (course_id, exam_date, hours_per_day) =>
  request('POST', '/schedule/generate', { course_id, exam_date, hours_per_day })

// Health
export const getHealth = () => request('GET', '/health')
