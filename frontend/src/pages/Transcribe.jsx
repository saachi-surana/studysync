import { useState, useEffect } from 'react'
import FileUpload from '../components/FileUpload'
import NoteCard from '../components/NoteCard'
import { transcribeFile, generateNotes, getLectures, getLecture } from '../api'

const STEPS = [
  { key: 'idle' },
  { key: 'uploading', label: 'Uploading file...' },
  { key: 'transcribing', label: 'Transcribing audio...' },
  { key: 'generating', label: 'Generating notes...' },
  { key: 'done' },
]

export default function Transcribe({ course }) {
  const [step, setStep] = useState('idle')
  const [error, setError] = useState(null)
  const [currentLecture, setCurrentLecture] = useState(null)
  const [lectures, setLectures] = useState([])
  const [expandedId, setExpandedId] = useState(null)
  const [expandedData, setExpandedData] = useState({})

  useEffect(() => {
    if (course) loadLectures()
  }, [course])

  const loadLectures = async () => {
    try {
      const data = await getLectures(course.id)
      setLectures(data)
    } catch (e) {
      console.error('Failed to load lectures', e)
    }
  }

  const handleFile = async (files) => {
    const file = files[0]
    setError(null)
    setCurrentLecture(null)

    try {
      setStep('uploading')
      setStep('transcribing')
      const transcribeResult = await transcribeFile(file, course.id, file.name.split('.')[0])

      setStep('generating')
      const notesResult = await generateNotes(transcribeResult.transcript, transcribeResult.lecture_id)

      setCurrentLecture({
        ...transcribeResult,
        notes: notesResult.notes,
      })
      setStep('done')
      loadLectures()
    } catch (e) {
      setError(e.message)
      setStep('idle')
    }
  }

  const toggleLecture = async (id) => {
    if (expandedId === id) {
      setExpandedId(null)
      return
    }
    setExpandedId(id)
    if (!expandedData[id]) {
      try {
        const data = await getLecture(id)
        setExpandedData(prev => ({ ...prev, [id]: data }))
      } catch (e) {
        console.error('Failed to load lecture', e)
      }
    }
  }

  const statusLabel = STEPS.find(s => s.key === step)?.label

  return (
    <div className="flex flex-col gap-6">
      {/* Upload */}
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-4">Upload Lecture</h2>
        <FileUpload
          onFile={handleFile}
          accept="audio/*,video/*,.mp3,.mp4,.m4a,.wav,.ogg,.mkv,.avi,.mov"
          label="Drop your lecture recording here"
          sublabel="Supports mp3, mp4, m4a, wav, ogg, mkv, avi, mov"
          disabled={step !== 'idle' && step !== 'done'}
        />

        {/* Status */}
        {step !== 'idle' && step !== 'done' && (
          <div className="flex items-center gap-3 mt-4">
            <div className="w-5 h-5 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            <span className="text-subtle text-sm">{statusLabel}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">
            {error}
          </div>
        )}
      </div>

      {/* Latest result */}
      {currentLecture && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-text">{currentLecture.title}</h3>
              <p className="text-muted text-xs mt-0.5">Language: {currentLecture.language}</p>
            </div>
            <span className="text-xs bg-pine bg-opacity-20 text-pine px-2 py-1 rounded-full">New</span>
          </div>

          {/* Transcript preview */}
          <details className="mb-4">
            <summary className="text-muted text-sm cursor-pointer hover:text-subtle">
              View transcript
            </summary>
            <div className="mt-2 p-3 bg-overlay rounded-lg max-h-48 overflow-y-auto">
              <p className="text-subtle text-sm leading-relaxed font-mono whitespace-pre-wrap">
                {currentLecture.transcript}
              </p>
            </div>
          </details>

          <NoteCard notes={currentLecture.notes} />
        </div>
      )}

      {/* Past lectures */}
      {lectures.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-text mb-3">Past Lectures</h3>
          <div className="flex flex-col gap-2">
            {lectures.map(l => (
              <div key={l.id} className="border border-highlight rounded-lg overflow-hidden">
                <button
                  className="w-full flex items-center justify-between px-4 py-3 bg-overlay hover:bg-highlight transition-colors text-left"
                  onClick={() => toggleLecture(l.id)}
                >
                  <div>
                    <p className="text-text text-sm font-medium">{l.title}</p>
                    <p className="text-muted text-xs mt-0.5">
                      {new Date(l.created_at).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <svg
                    className={`w-4 h-4 text-muted transition-transform duration-200 ${expandedId === l.id ? 'rotate-180' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {expandedId === l.id && (
                  <div className="px-4 py-3 bg-surface border-t border-highlight">
                    {expandedData[l.id] ? (
                      <>
                        <details className="mb-4">
                          <summary className="text-muted text-sm cursor-pointer hover:text-subtle">
                            View transcript
                          </summary>
                          <div className="mt-2 p-3 bg-overlay rounded-lg max-h-40 overflow-y-auto">
                            <p className="text-subtle text-xs leading-relaxed font-mono whitespace-pre-wrap">
                              {expandedData[l.id].transcript}
                            </p>
                          </div>
                        </details>
                        <NoteCard notes={expandedData[l.id].notes} />
                      </>
                    ) : (
                      <div className="flex items-center gap-2 py-2">
                        <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
                        <span className="text-muted text-sm">Loading...</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {lectures.length === 0 && step === 'idle' && !currentLecture && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">🎙️</p>
          <p>No lectures yet. Upload a recording to get started.</p>
        </div>
      )}
    </div>
  )
}
