import { useState } from 'react'

function Section({ title, color, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="border border-highlight rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-overlay hover:bg-highlight transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <span className={`font-semibold text-sm ${color}`}>{title}</span>
        <svg
          className={`w-4 h-4 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && <div className="px-4 py-3 bg-surface">{children}</div>}
    </div>
  )
}

function EmptyState({ text }) {
  return <p className="text-muted text-sm italic">{text}</p>
}

export default function NoteCard({ notes }) {
  if (!notes) return <EmptyState text="No notes generated yet." />

  const {
    key_concepts = [],
    definitions = [],
    formulas = [],
    important_examples = [],
    things_to_review = [],
    raw,
    parse_error,
  } = notes

  if (parse_error) {
    return (
      <div className="rounded-lg bg-overlay p-4">
        <p className="text-love text-sm mb-2">Note: could not parse structured output.</p>
        <pre className="text-subtle text-xs whitespace-pre-wrap font-mono">{raw}</pre>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <Section title="Key Concepts" color="text-pine" defaultOpen>
        {key_concepts.length === 0 ? (
          <EmptyState text="No key concepts found." />
        ) : (
          <ul className="space-y-1">
            {key_concepts.map((c, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-pine mt-1">•</span>
                <span className="text-text">{c}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Definitions" color="text-iris">
        {definitions.length === 0 ? (
          <EmptyState text="No definitions found." />
        ) : (
          <dl className="space-y-2">
            {definitions.map((d, i) => (
              <div key={i}>
                <dt className="text-iris font-semibold text-sm">{d.term}</dt>
                <dd className="text-subtle text-sm ml-3">{d.definition}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      <Section title="Formulas" color="text-foam">
        {formulas.length === 0 ? (
          <EmptyState text="No formulas found." />
        ) : (
          <div className="space-y-3">
            {formulas.map((f, i) => (
              <div key={i}>
                <p className="text-foam font-semibold text-sm">{f.name}</p>
                <code className="block bg-overlay text-foam font-mono text-sm px-3 py-1 rounded mt-1">
                  {f.formula}
                </code>
                {f.description && (
                  <p className="text-subtle text-xs mt-1">{f.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Important Examples" color="text-gold">
        {important_examples.length === 0 ? (
          <EmptyState text="No examples found." />
        ) : (
          <ul className="space-y-1">
            {important_examples.map((ex, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-gold mt-1">→</span>
                <span className="text-text">{ex}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Things to Review" color="text-love">
        {things_to_review.length === 0 ? (
          <EmptyState text="Nothing flagged for review." />
        ) : (
          <ul className="space-y-1">
            {things_to_review.map((t, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-love mt-1">⚑</span>
                <span className="text-text">{t}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
