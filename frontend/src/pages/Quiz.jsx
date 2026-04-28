import { useState, useEffect } from 'react'
import QuizCard from '../components/QuizCard'
import { generateQuiz, completeQuiz, getQuizHistory } from '../api'

const COUNT_OPTIONS = [5, 10, 15, 20]

export default function Quiz({ course, topicFocus, onClearTopic }) {
  const [count, setCount] = useState(10)
  const [session, setSession] = useState(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [results, setResults] = useState([])
  const [phase, setPhase] = useState('setup')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])

  useEffect(() => {
    if (course) loadHistory()
  }, [course])

  // Auto-generate when topicFocus is set
  useEffect(() => {
    if (topicFocus && phase === 'setup' && !loading) {
      handleGenerate(topicFocus)
    }
  }, [topicFocus])

  const loadHistory = async () => {
    try {
      const data = await getQuizHistory(course.id)
      setHistory(data)
    } catch (e) {
      console.error('Failed to load history', e)
    }
  }

  const handleGenerate = async (topic = null) => {
    setError(null)
    setLoading(true)
    try {
      const data = await generateQuiz(course.id, count, topic || null)
      setSession(data)
      setCurrentIndex(0)
      setResults([])
      setPhase('quiz')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
      if (onClearTopic) onClearTopic()
    }
  }

  const handleNext = async (wasCorrect) => {
    const newResults = [...results, { correct: wasCorrect }]
    setResults(newResults)

    if (currentIndex + 1 >= session.questions.length) {
      const score = newResults.filter(r => r.correct).length / newResults.length
      try {
        await completeQuiz(session.session_id, score)
      } catch (e) {
        console.error('Failed to save score', e)
      }
      setPhase('results')
      loadHistory()
    } else {
      setCurrentIndex(i => i + 1)
    }
  }

  const handleRestart = () => {
    setSession(null)
    setCurrentIndex(0)
    setResults([])
    setPhase('setup')
    setError(null)
  }

  const correctCount = results.filter(r => r.correct).length
  const percentage = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0
  const scoreColor = percentage >= 80 ? 'text-pine' : percentage >= 60 ? 'text-gold' : 'text-love'
  const wrongResults = results.map((r, i) => ({ ...r, index: i })).filter(r => !r.correct)

  if (phase === 'quiz' && session) {
    return (
      <div className="card max-w-2xl mx-auto">
        <QuizCard
          question={session.questions[currentIndex]}
          index={currentIndex}
          total={session.questions.length}
          onNext={handleNext}
          isLast={currentIndex + 1 >= session.questions.length}
          courseId={course.id}
        />
      </div>
    )
  }

  if (phase === 'results') {
    return (
      <div className="flex flex-col gap-6 max-w-2xl mx-auto">
        <div className="card text-center">
          <div className="text-6xl mb-2">
            {percentage >= 80 ? '🎉' : percentage >= 60 ? '📚' : '💪'}
          </div>
          <h2 className="text-2xl font-bold text-text mb-1">Quiz Complete!</h2>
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

          <button onClick={handleRestart} className="btn-primary w-full">
            Try Again with New Questions
          </button>
        </div>

        {/* Weak Spots */}
        {wrongResults.length > 0 && (
          <div className="card text-left">
            <h3 className="font-semibold text-love mb-3 flex items-center gap-2">
              <span>⚠</span> Weak Spots from this Quiz
            </h3>
            <div className="flex flex-col gap-2">
              {wrongResults.map(r => (
                <div key={r.index} className="p-3 bg-love bg-opacity-10 border border-love border-opacity-30 rounded-lg">
                  <p className="text-text text-sm mb-1">{session.questions[r.index]?.question}</p>
                  <p className="text-muted text-xs">
                    Your answer: <span className="text-love font-medium">{r.correct ? '✓' : session.questions[r.index]?.correct}</span>
                    {' · '}
                    Correct: <span className="text-pine font-medium">{session.questions[r.index]?.correct}</span>
                  </p>
                </div>
              ))}
            </div>
            <p className="text-muted text-xs mt-3">
              These are tracked in your <span className="text-iris">Weak Areas</span> tab for long-term analysis.
            </p>
          </div>
        )}
      </div>
    )
  }

  // Setup phase
  return (
    <div className="flex flex-col gap-6">
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-4">
          {topicFocus ? `Practice Quiz: ${topicFocus}` : 'Practice Quiz'}
        </h2>

        {topicFocus && (
          <div className="mb-4 p-2.5 bg-iris bg-opacity-10 border border-iris border-opacity-30 rounded-lg flex items-center justify-between">
            <p className="text-iris text-sm">Focused on: <span className="font-semibold">{topicFocus}</span></p>
            <button onClick={onClearTopic} className="text-muted text-xs hover:text-subtle">✕ Clear</button>
          </div>
        )}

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
          onClick={() => handleGenerate(topicFocus)}
          disabled={loading}
          className="btn-primary w-full"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-text border-t-transparent rounded-full animate-spin" />
              Generating {count} questions...
            </span>
          ) : (
            `Generate ${count}-Question Quiz`
          )}
        </button>

        {error && (
          <div className="mt-3 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">
            {error}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-text mb-3">Past Sessions</h3>
          <div className="flex flex-col gap-2">
            {history.map(h => {
              const pct = h.score != null ? Math.round(h.score * 100) : null
              const color = pct == null ? 'text-muted' : pct >= 80 ? 'text-pine' : pct >= 60 ? 'text-gold' : 'text-love'
              return (
                <div key={h.id} className="flex items-center justify-between px-3 py-2 bg-overlay rounded-lg">
                  <span className="text-subtle text-sm">
                    {h.completed_at
                      ? new Date(h.completed_at).toLocaleDateString('en-US', {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                        })
                      : 'In progress'}
                  </span>
                  <span className={`font-bold text-sm ${color}`}>
                    {pct != null ? `${pct}%` : '—'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {history.length === 0 && !topicFocus && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">🧠</p>
          <p>No quizzes taken yet. Generate one above!</p>
        </div>
      )}
    </div>
  )
}
