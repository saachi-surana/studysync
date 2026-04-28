import { useState, useEffect } from 'react'
import FileUpload from '../components/FileUpload'
import { uploadPracticeExam, getPracticeExams, generatePracticeQuestions, checkPracticeAnswer } from '../api'

const COUNT_OPTIONS = [5, 10, 15, 20]
const GENERATING_STEPS = [
  'Analyzing exam format...',
  "Generating questions in professor's style...",
]

const OPTION_LABELS = ['A', 'B', 'C', 'D']

export default function Practice({ course }) {
  const [exams, setExams] = useState([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)

  // quiz state
  const [selectedExam, setSelectedExam] = useState(null)
  const [count, setCount] = useState(10)
  const [generating, setGenerating] = useState(false)
  const [genStep, setGenStep] = useState(0)
  const [questions, setQuestions] = useState([])
  const [quizPhase, setQuizPhase] = useState('setup') // setup | active | results
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [checking, setChecking] = useState(false)
  const [results, setResults] = useState([]) // [{correct, userAnswer, correctAnswer}]
  const [quizError, setQuizError] = useState(null)

  useEffect(() => {
    if (course) loadExams()
  }, [course])

  useEffect(() => {
    let interval
    if (generating) {
      interval = setInterval(() => setGenStep(s => (s + 1) % GENERATING_STEPS.length), 2000)
    } else {
      setGenStep(0)
    }
    return () => clearInterval(interval)
  }, [generating])

  const loadExams = async () => {
    try {
      const data = await getPracticeExams(course.id)
      setExams(data)
    } catch (e) {
      console.error('Failed to load practice exams', e)
    }
  }

  const handleUpload = async (files) => {
    setUploadError(null)
    setUploading(true)
    try {
      await Promise.all(Array.from(files).map(f => uploadPracticeExam(f, course.id)))
      await loadExams()
    } catch (e) {
      setUploadError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const handleSelectExam = (exam) => {
    setSelectedExam(exam)
    setQuizPhase('setup')
    setQuestions([])
    setResults([])
    setCurrentIndex(0)
    setSelectedAnswer(null)
    setFeedback(null)
    setQuizError(null)
  }

  const handleGenerate = async () => {
    setQuizError(null)
    setGenerating(true)
    try {
      const data = await generatePracticeQuestions(selectedExam.id, count)
      setQuestions(data.questions)
      setCurrentIndex(0)
      setResults([])
      setSelectedAnswer(null)
      setFeedback(null)
      setQuizPhase('active')
    } catch (e) {
      setQuizError(e.message)
    } finally {
      setGenerating(false)
    }
  }

  const handleSelectAnswer = async (optIndex) => {
    if (selectedAnswer !== null || checking) return
    setSelectedAnswer(optIndex)
    setChecking(true)
    const q = questions[currentIndex]
    try {
      const result = await checkPracticeAnswer(q.question, q.options, q.correct, optIndex, q.explanation, course.id)
      setFeedback(result)
    } catch {
      setFeedback({
        is_correct: optIndex === q.correct,
        feedback: q.explanation || '',
        tip: '',
      })
    } finally {
      setChecking(false)
    }
  }

  const handleNext = () => {
    const q = questions[currentIndex]
    const newResults = [
      ...results,
      {
        correct: feedback?.is_correct ?? selectedAnswer === q.correct,
        userAnswer: selectedAnswer,
        correctAnswer: q.correct,
      },
    ]
    setResults(newResults)

    if (currentIndex + 1 >= questions.length) {
      setQuizPhase('results')
    } else {
      setCurrentIndex(i => i + 1)
      setSelectedAnswer(null)
      setFeedback(null)
    }
  }

  const handleTryAgain = () => {
    setQuizPhase('setup')
    setQuestions([])
    setResults([])
    setCurrentIndex(0)
    setSelectedAnswer(null)
    setFeedback(null)
    setQuizError(null)
  }

  const handleBack = () => {
    setSelectedExam(null)
    setQuizPhase('setup')
    setQuestions([])
    setResults([])
    setCurrentIndex(0)
    setSelectedAnswer(null)
    setFeedback(null)
    setQuizError(null)
  }

  const getOptionStyle = (optIndex) => {
    if (selectedAnswer === null) {
      return 'border-highlight bg-overlay text-text hover:border-muted hover:bg-highlight cursor-pointer'
    }
    const q = questions[currentIndex]
    if (optIndex === q.correct) {
      return 'border-pine bg-pine bg-opacity-15 text-text'
    }
    if (optIndex === selectedAnswer) {
      return 'border-love bg-love bg-opacity-15 text-text'
    }
    return 'border-highlight bg-surface text-muted cursor-not-allowed'
  }

  // Results screen
  if (selectedExam && quizPhase === 'results') {
    const correctCount = results.filter(r => r.correct).length
    const percentage = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0
    const scoreColor = percentage >= 80 ? 'text-pine' : percentage >= 60 ? 'text-gold' : 'text-love'
    const wrongResults = results.map((r, i) => ({ ...r, index: i })).filter(r => !r.correct)

    return (
      <div className="flex flex-col gap-6">
        <button onClick={handleBack} className="text-muted text-sm hover:text-subtle flex items-center gap-1 w-fit">
          ← Back to exams
        </button>

        <div className="card text-center">
          <div className="text-6xl mb-2">
            {percentage >= 80 ? '🎉' : percentage >= 60 ? '📚' : '💪'}
          </div>
          <h2 className="text-2xl font-bold text-text mb-1">Practice Complete!</h2>
          <p className="text-muted text-sm mb-4">{selectedExam.title}</p>
          <div className={`text-5xl font-bold my-4 ${scoreColor}`}>{percentage}%</div>

          <div className="flex justify-center gap-8 mb-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-pine">{correctCount}</p>
              <p className="text-muted text-sm">Correct</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-love">{results.length - correctCount}</p>
              <p className="text-muted text-sm">Incorrect</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-subtle">{results.length}</p>
              <p className="text-muted text-sm">Total</p>
            </div>
          </div>

          {/* Progress dots */}
          <div className="flex gap-1 justify-center mb-6 flex-wrap">
            {results.map((r, i) => (
              <div
                key={i}
                className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-bold
                  ${r.correct ? 'bg-pine text-base' : 'bg-love text-base'}`}
              >
                {i + 1}
              </div>
            ))}
          </div>

          {/* Wrong questions breakdown */}
          {wrongResults.length > 0 && (
            <div className="text-left mb-6">
              <p className="text-subtle text-sm font-semibold mb-3">Questions to review:</p>
              <div className="flex flex-col gap-2">
                {wrongResults.map(r => (
                  <div key={r.index} className="p-3 bg-love bg-opacity-10 border border-love border-opacity-30 rounded-lg text-left">
                    <p className="text-text text-sm mb-1">Q{r.index + 1}: {questions[r.index]?.question}</p>
                    <p className="text-muted text-xs">
                      Correct answer:{' '}
                      <span className="text-pine font-medium">
                        {OPTION_LABELS[r.correctAnswer]}) {questions[r.index]?.options[r.correctAnswer]}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button onClick={handleTryAgain} className="btn-primary w-full">
            Try Again with New Questions
          </button>
        </div>
      </div>
    )
  }

  // Active quiz screen
  if (selectedExam && quizPhase === 'active' && questions.length > 0) {
    const q = questions[currentIndex]
    const total = questions.length

    return (
      <div className="flex flex-col gap-6 max-w-2xl mx-auto">
        <button onClick={handleBack} className="text-muted text-sm hover:text-subtle flex items-center gap-1 w-fit">
          ← Back to exams
        </button>

        <div className="card">
          {/* Progress */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-muted text-sm">Question {currentIndex + 1} of {total}</span>
            <div className="flex gap-1">
              {Array.from({ length: total }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i < currentIndex ? 'w-6 bg-pine' :
                    i === currentIndex ? 'w-6 bg-iris' :
                    'w-4 bg-highlight'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Question */}
          <div className="mb-5 p-4 bg-overlay rounded-lg">
            <p className="text-text font-medium leading-relaxed">{q.question}</p>
          </div>

          {/* Options */}
          <div className="flex flex-col gap-3 mb-4">
            {q.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => handleSelectAnswer(i)}
                disabled={selectedAnswer !== null || checking}
                className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all duration-200 font-medium text-sm ${getOptionStyle(i)}`}
              >
                <span className="font-bold mr-2">{OPTION_LABELS[i]})</span>
                {opt}
              </button>
            ))}
          </div>

          {/* Loading indicator while checking */}
          {checking && (
            <div className="flex items-center gap-2 py-2">
              <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
              <span className="text-subtle text-sm">Checking answer...</span>
            </div>
          )}

          {/* Feedback */}
          {feedback && (
            <div className={`card border mb-4 ${feedback.is_correct ? 'border-pine' : 'border-love'}`}>
              <div className="flex items-center gap-2 mb-2">
                {feedback.is_correct ? (
                  <span className="text-pine font-bold text-lg">✓ Correct!</span>
                ) : (
                  <span className="text-love font-bold text-lg">✗ Not quite</span>
                )}
              </div>
              {feedback.feedback && (
                <p className="text-subtle text-sm leading-relaxed mb-2">{feedback.feedback}</p>
              )}
              {feedback.tip && (
                <p className="text-iris text-xs">
                  <span className="font-semibold">Study tip: </span>
                  {feedback.tip}
                </p>
              )}
            </div>
          )}

          {feedback && (
            <button
              onClick={handleNext}
              className={currentIndex + 1 >= total ? 'btn-love' : 'btn-primary'}
            >
              {currentIndex + 1 >= total ? 'See Results' : 'Next Question →'}
            </button>
          )}
        </div>
      </div>
    )
  }

  // Quiz setup screen (exam selected, not yet generated)
  if (selectedExam && quizPhase === 'setup') {
    return (
      <div className="flex flex-col gap-6">
        <button onClick={handleBack} className="text-muted text-sm hover:text-subtle flex items-center gap-1 w-fit">
          ← Back to exams
        </button>

        <div className="card">
          <h2 className="text-lg font-semibold text-text mb-1">Generate Practice Quiz</h2>
          <p className="text-muted text-sm mb-4">
            Based on: <span className="text-subtle font-medium">{selectedExam.title}</span>
          </p>

          <div className="mb-5">
            <label className="text-subtle text-sm mb-2 block">Number of questions</label>
            <div className="flex gap-2">
              {COUNT_OPTIONS.map(n => (
                <button
                  key={n}
                  onClick={() => setCount(n)}
                  className={`px-4 py-2 rounded-lg font-medium text-sm border-2 transition-all duration-150
                    ${count === n
                      ? 'border-pine bg-pine bg-opacity-15 text-text'
                      : 'border-highlight bg-overlay text-muted hover:border-muted'
                    }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="btn-primary w-full"
          >
            {generating ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-text border-t-transparent rounded-full animate-spin" />
                {GENERATING_STEPS[genStep]}
              </span>
            ) : (
              `Generate ${count}-Question Practice Quiz`
            )}
          </button>

          {quizError && (
            <div className="mt-3 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">
              {quizError}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Upload view (default / no exam selected)
  return (
    <div className="flex flex-col gap-6">
      {/* Upload card */}
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-1">Upload a Past Exam</h2>
        <p className="text-muted text-sm mb-4">
          StudySync will analyze the exam format and generate new practice questions in the same style.
        </p>
        <FileUpload
          onFile={handleUpload}
          accept=".pdf"
          label="Drop PDF exam here"
          sublabel="StudySync will study the professor's question style"
          disabled={uploading}
        />
        {uploading && (
          <div className="flex items-center gap-2 mt-3">
            <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            <span className="text-subtle text-sm">Uploading & extracting text...</span>
          </div>
        )}
        {uploadError && (
          <div className="mt-3 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">
            {uploadError}
          </div>
        )}
      </div>

      {/* Past exams list */}
      {exams.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-text mb-3">Your Practice Exams</h3>
          <p className="text-muted text-xs mb-3">Click an exam to generate a new practice quiz from it</p>
          <div className="flex flex-col gap-2">
            {exams.map(exam => (
              <button
                key={exam.id}
                onClick={() => handleSelectExam(exam)}
                className="flex items-center justify-between px-4 py-3 bg-overlay hover:bg-highlight border border-highlight hover:border-muted rounded-lg transition-all duration-150 text-left group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-lg">📄</span>
                  <div>
                    <p className="text-text text-sm font-medium">{exam.title}</p>
                    <p className="text-muted text-xs">
                      {new Date(exam.created_at).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
                <span className="text-muted text-xs group-hover:text-pine transition-colors">
                  Generate quiz →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {exams.length === 0 && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">📝</p>
          <p>No practice exams yet. Upload a past exam above!</p>
        </div>
      )}
    </div>
  )
}
