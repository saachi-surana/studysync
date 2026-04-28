import { useState } from 'react'
import { analyzeGaps } from '../api'

export default function GapAnalysis({ course }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const handleAnalyze = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await analyzeGaps(course.id)
      setResult(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-1">Topic Gap Analyzer</h2>
        <p className="text-muted text-sm mb-4">
          Compare what's covered in lectures vs. what appears on exams to find exactly where to focus.
        </p>
        <button onClick={handleAnalyze} disabled={loading} className="btn-primary w-full">
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-text border-t-transparent rounded-full animate-spin" />
              Analyzing gaps...
            </span>
          ) : 'Analyze Topic Gaps'}
        </button>
        {error && (
          <div className="mt-3 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">{error}</div>
        )}
      </div>

      {result && (
        <>
          {result.high_priority?.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid #eb6f92' }}>
              <h3 className="font-semibold text-love mb-3">🎯 Focus on these for the exam</h3>
              <div className="flex flex-col gap-2">
                {result.high_priority.map((item, i) => (
                  <div key={i} className="p-3 bg-love bg-opacity-10 rounded-lg">
                    <p className="text-text font-medium text-sm">{item.topic}</p>
                    <p className="text-muted text-xs mt-1 leading-relaxed">{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.under_covered?.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid #f6c177' }}>
              <h3 className="font-semibold text-gold mb-3">📖 Review these — exam topics with light lecture coverage</h3>
              <div className="flex flex-col gap-2">
                {result.under_covered.map((item, i) => (
                  <div key={i} className="p-3 bg-gold bg-opacity-10 rounded-lg">
                    <p className="text-text font-medium text-sm">{item.topic}</p>
                    <p className="text-subtle text-xs mt-0.5">
                      Lectures: {item.lecture_mentions} · Exams: {item.exam_mentions}
                    </p>
                    <p className="text-muted text-xs mt-1 leading-relaxed">{item.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.over_covered?.length > 0 && (
            <div className="card">
              <h3 className="font-semibold text-muted mb-3">✓ You know this well — heavy lecture, light exam coverage</h3>
              <div className="flex flex-col gap-2">
                {result.over_covered.map((item, i) => (
                  <div key={i} className="p-3 bg-overlay rounded-lg">
                    <p className="text-subtle font-medium text-sm">{item.topic}</p>
                    <p className="text-muted text-xs mt-0.5 leading-relaxed">{item.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {!result && !loading && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">🔍</p>
          <p>Click Analyze to find gaps between your lectures and exams.</p>
          <p className="text-xs mt-2">Requires uploaded lectures and past exams.</p>
        </div>
      )}
    </div>
  )
}
