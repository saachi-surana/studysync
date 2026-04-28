import { useState, useEffect, useRef } from 'react'
import { explainConcept } from '../api'

const CARD_STYLES = [
  { label: 'Technical',      accent: 'text-pine',  border: 'border-pine',  bg: 'bg-pine bg-opacity-10'  },
  { label: 'Simple Analogy', accent: 'text-iris',  border: 'border-iris',  bg: 'bg-iris bg-opacity-10'  },
  { label: 'Example',        accent: 'text-foam',  border: 'border-foam',  bg: 'bg-foam bg-opacity-10'  },
]

const CARD_KEYS = ['technical', 'simple_analogy', 'concrete_example']

export default function ConceptExplainer({ course }) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([]) // [{concept, result}]
  const [expanded, setExpanded] = useState(false)
  const inputRef = useRef(null)

  // Reset when course changes
  useEffect(() => {
    setInput('')
    setResult(null)
    setHistory([])
    setExpanded(false)
  }, [course?.id])

  const handleSubmit = async (concept) => {
    const c = concept.trim()
    if (!c || loading) return
    setLoading(true)
    setExpanded(true)
    try {
      const data = await explainConcept(c, course.id)
      setResult({ concept: c, data })
      setHistory(prev => {
        const filtered = prev.filter(h => h.concept !== c)
        return [{ concept: c, data }, ...filtered].slice(0, 5)
      })
      setInput('')
    } catch {
      // silently fail — explainer is optional
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSubmit(input)
    if (e.key === 'Escape') { setExpanded(false); setResult(null) }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Search bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Explain a concept..."
            className="input w-full pr-10 text-sm"
            disabled={loading}
          />
          {loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
        <button
          onClick={() => handleSubmit(input)}
          disabled={!input.trim() || loading}
          className="btn-primary text-sm px-4"
        >
          Explain
        </button>
        {(result || history.length > 0) && (
          <button
            onClick={() => { setExpanded(false); setResult(null) }}
            className="btn-secondary text-sm px-3"
          >
            ✕
          </button>
        )}
      </div>

      {/* History chips */}
      {history.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {history.map(h => (
            <button
              key={h.concept}
              onClick={() => { setResult(h); setExpanded(true) }}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors
                ${result?.concept === h.concept
                  ? 'bg-pine bg-opacity-20 border-pine text-text'
                  : 'bg-overlay border-highlight text-subtle hover:border-muted hover:text-text'}`}
            >
              {h.concept}
            </button>
          ))}
        </div>
      )}

      {/* Explanation cards */}
      {expanded && result && (
        <div className="flex flex-col gap-3">
          {result.data.one_line_summary && (
            <p className="text-subtle text-sm italic px-1">"{result.data.one_line_summary}"</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {CARD_STYLES.map((style, i) => (
              <div key={style.label} className={`rounded-xl p-4 border ${style.bg} ${style.border}`}>
                <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${style.accent}`}>
                  {style.label}
                </p>
                <p className="text-text text-sm leading-relaxed">
                  {result.data[CARD_KEYS[i]] || '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
