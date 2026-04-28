import { useState } from 'react'
import { checkAnswer } from '../api'

const OPTION_COLORS = {
  correct: 'border-pine bg-pine bg-opacity-15 text-text',
  incorrect: 'border-love bg-love bg-opacity-15 text-text',
  neutral: 'border-highlight bg-overlay text-text hover:border-muted hover:bg-highlight',
  disabled: 'border-highlight bg-surface text-muted cursor-not-allowed',
}

export default function QuizCard({ question, index, total, onNext, isLast, courseId }) {
  const [selected, setSelected] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSelect = async (letter) => {
    if (selected || loading) return
    setSelected(letter)
    setLoading(true)

    try {
      const result = await checkAnswer(
        question.question,
        letter,
        question.correct,
        question.explanation,
        courseId,
      )
      setFeedback(result)
    } catch {
      setFeedback({
        is_correct: letter === question.correct,
        feedback: question.explanation || '',
        tip: '',
      })
    } finally {
      setLoading(false)
    }
  }

  const getOptionColor = (letter) => {
    if (!selected) return OPTION_COLORS.neutral
    if (letter === question.correct) return OPTION_COLORS.correct
    if (letter === selected && letter !== question.correct) return OPTION_COLORS.incorrect
    return OPTION_COLORS.disabled
  }

  const letters = ['A', 'B', 'C', 'D']

  return (
    <div className="flex flex-col gap-5">
      {/* Progress */}
      <div className="flex items-center justify-between">
        <span className="text-muted text-sm">Question {index + 1} of {total}</span>
        <div className="flex gap-1">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i < index ? 'w-6 bg-pine' : i === index ? 'w-6 bg-iris' : 'w-4 bg-highlight'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Question */}
      <div className="card">
        <p className="text-text font-medium leading-relaxed">{question.question}</p>
      </div>

      {/* Options */}
      <div className="flex flex-col gap-3">
        {question.options.map((opt, i) => {
          const letter = letters[i]
          return (
            <button
              key={letter}
              onClick={() => handleSelect(letter)}
              disabled={!!selected || loading}
              className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all duration-200 font-medium text-sm ${getOptionColor(letter)}`}
            >
              <span className="font-bold mr-2">{letter})</span>
              {opt.replace(/^[ABCD]\)\s*/, '')}
            </button>
          )
        })}
      </div>

      {/* Feedback */}
      {feedback && (
        <div className={`card border ${feedback.is_correct ? 'border-pine' : 'border-love'}`}>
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

      {/* Next button */}
      {feedback && (
        <button
          onClick={() => onNext(feedback.is_correct)}
          className={isLast ? 'btn-love' : 'btn-primary'}
        >
          {isLast ? 'See Results' : 'Next Question →'}
        </button>
      )}
    </div>
  )
}
