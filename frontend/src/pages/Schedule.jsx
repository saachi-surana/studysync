import { useState } from 'react'
import { generateSchedule } from '../api'

const PRIORITY_COLORS = {
  high:   { border: '#eb6f92', text: 'text-love',   bg: 'bg-love bg-opacity-5' },
  medium: { border: '#f6c177', text: 'text-gold',   bg: 'bg-gold bg-opacity-5' },
  low:    { border: '#31748f', text: 'text-pine',   bg: 'bg-pine bg-opacity-5' },
}

export default function Schedule({ course }) {
  const [examDate, setExamDate] = useState('')
  const [hoursPerDay, setHoursPerDay] = useState(4)
  const [loading, setLoading] = useState(false)
  const [schedule, setSchedule] = useState(null)
  const [error, setError] = useState(null)

  const today = new Date().toISOString().split('T')[0]

  const handleGenerate = async () => {
    if (!examDate) return
    setLoading(true)
    setError(null)
    try {
      const data = await generateSchedule(course.id, examDate, hoursPerDay)
      setSchedule(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (d) => {
    try {
      return new Date(d + 'T12:00:00').toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric',
      })
    } catch {
      return d
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-4">Study Schedule Generator</h2>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-subtle text-sm mb-1.5 block">Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={e => setExamDate(e.target.value)}
              className="input w-full"
              min={today}
            />
          </div>

          <div>
            <label className="text-subtle text-sm mb-1.5 block">
              Study hours per day: <span className="text-text font-semibold">{hoursPerDay}h</span>
            </label>
            <input
              type="range"
              min="1"
              max="8"
              value={hoursPerDay}
              onChange={e => setHoursPerDay(Number(e.target.value))}
              className="w-full accent-pine cursor-pointer"
            />
            <div className="flex justify-between text-muted text-xs mt-1">
              <span>1h</span>
              <span>4h</span>
              <span>8h</span>
            </div>
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading || !examDate}
            className="btn-primary w-full"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-text border-t-transparent rounded-full animate-spin" />
                Building your study plan...
              </span>
            ) : 'Generate Plan'}
          </button>

          {error && (
            <div className="p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">{error}</div>
          )}
        </div>
      </div>

      {schedule && (
        <>
          {schedule.weak_areas_flagged?.length > 0 && (
            <div className="p-3 bg-love bg-opacity-10 border border-love border-opacity-50 rounded-lg flex items-start gap-2">
              <span className="text-love text-sm mt-0.5">⚠</span>
              <div>
                <p className="text-love text-sm font-semibold">Weak areas being prioritized</p>
                <p className="text-love text-xs mt-0.5 opacity-80">
                  {schedule.weak_areas_flagged.join(' · ')}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {schedule.days?.map((day, i) => {
              const p = PRIORITY_COLORS[day.priority] || PRIORITY_COLORS.low
              return (
                <div
                  key={i}
                  className="card"
                  style={{ borderLeft: `4px solid ${p.border}` }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="text-muted text-xs uppercase tracking-wide">{formatDate(day.date)}</p>
                      <p className={`font-semibold text-sm mt-0.5 ${p.text}`}>{day.focus_topic}</p>
                    </div>
                    <span className="text-muted text-xs bg-overlay px-2 py-1 rounded-md shrink-0 ml-3">
                      {day.hours}h
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {day.tasks?.map((task, j) => (
                      <li key={j} className="flex items-start gap-2">
                        <input type="checkbox" className="mt-0.5 accent-pine shrink-0" />
                        <span className="text-subtle text-xs leading-relaxed">{task}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </>
      )}

      {!schedule && !loading && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">📅</p>
          <p>Set your exam date and generate a personalized day-by-day study plan.</p>
          <p className="text-xs mt-2">Weak areas from your quiz history are automatically prioritized.</p>
        </div>
      )}
    </div>
  )
}
