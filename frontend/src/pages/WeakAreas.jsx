import { useState, useEffect } from 'react'
import { getWrongAnswers, analyzeWrongAnswers, generateQuiz } from '../api'

export default function WeakAreas({ course, onPracticeTopic }) {
  const [data, setData] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (course) loadData()
  }, [course])

  const loadData = async () => {
    setLoading(true)
    try {
      const d = await getWrongAnswers(course.id)
      setData(d)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyze = async () => {
    setAnalyzing(true)
    try {
      const a = await analyzeWrongAnswers(course.id)
      setAnalysis(a)
    } catch (e) {
      setError(e.message)
    } finally {
      setAnalyzing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-pine border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!data || data.total === 0) {
    return (
      <div className="text-center py-16 text-muted">
        <p className="text-4xl mb-3">💡</p>
        <p className="font-medium text-subtle mb-1">No wrong answers tracked yet</p>
        <p className="text-sm">Take some quizzes or practice exams and your weak spots will appear here.</p>
      </div>
    )
  }

  const maxCount = Math.max(...data.grouped.map(g => g.count), 1)

  return (
    <div className="flex flex-col gap-6">
      {/* Bar chart */}
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-4">Wrong Answers by Topic</h2>
        <div className="flex flex-col gap-4">
          {data.grouped.map(group => (
            <div key={group.topic}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-text text-sm font-medium">{group.topic}</span>
                <span className="text-muted text-xs">{group.count} wrong</span>
              </div>
              <div className="h-2 bg-overlay rounded-full overflow-hidden">
                <div
                  className="h-full bg-love rounded-full transition-all duration-700"
                  style={{ width: `${(group.count / maxCount) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI analysis */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-text">Top 3 Things to Review</h3>
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="btn-secondary text-xs py-1.5"
          >
            {analyzing ? (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 border border-subtle border-t-transparent rounded-full animate-spin" />
                Analyzing...
              </span>
            ) : analysis ? 'Re-analyze' : 'Analyze with AI'}
          </button>
        </div>

        {analysis?.weak_topics?.length > 0 ? (
          <div className="flex flex-col gap-3">
            {analysis.weak_topics.slice(0, 3).map((wt, i) => (
              <div key={i} className="p-3 bg-overlay rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-love font-bold text-sm">{i + 1}.</span>
                    <span className="text-text font-medium text-sm">{wt.topic}</span>
                  </div>
                  <span className="text-muted text-xs">{wt.count} errors</span>
                </div>
                <p className="text-muted text-xs leading-relaxed">{wt.advice}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted text-sm">
            Click "Analyze with AI" to get personalized advice on your weak areas.
          </p>
        )}
      </div>

      {/* Full wrong answers grouped by topic */}
      <div className="flex flex-col gap-4">
        {data.grouped.map(group => (
          <div key={group.topic} className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-text">{group.topic}</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted bg-overlay px-2 py-1 rounded-full">
                  {group.count} question{group.count !== 1 ? 's' : ''}
                </span>
                <button
                  onClick={() => onPracticeTopic && onPracticeTopic(group.topic)}
                  className="btn-secondary text-xs py-1 px-3"
                >
                  Practice this topic →
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {group.answers.map(a => (
                <div key={a.id} className="p-3 bg-overlay rounded-lg">
                  <p className="text-text text-sm mb-2 leading-relaxed">{a.question}</p>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span>
                      Your answer:{' '}
                      <span className="text-love font-medium">{a.user_answer || '—'}</span>
                    </span>
                    <span>
                      Correct:{' '}
                      <span className="text-pine font-medium">{a.correct_answer || '—'}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">{error}</div>
      )}
    </div>
  )
}
