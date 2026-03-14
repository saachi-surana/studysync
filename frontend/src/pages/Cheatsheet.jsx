import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import FileUpload from '../components/FileUpload'
import { uploadExam, getExams, generateCheatsheet, getCheatsheet } from '../api'

const GENERATING_STEPS = [
  'Analyzing your exams...',
  'Cross-referencing lecture notes...',
  'Identifying high-frequency topics...',
  'Building your cheatsheet...',
]

export default function Cheatsheet({ course }) {
  const [exams, setExams] = useState([])
  const [uploading, setUploading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [genStep, setGenStep] = useState(0)
  const [cheatsheet, setCheatsheet] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (course) {
      loadExams()
      loadExistingCheatsheet()
    }
  }, [course])

  useEffect(() => {
    let interval
    if (generating) {
      interval = setInterval(() => {
        setGenStep(s => (s + 1) % GENERATING_STEPS.length)
      }, 2500)
    } else {
      setGenStep(0)
    }
    return () => clearInterval(interval)
  }, [generating])

  const loadExams = async () => {
    try {
      const data = await getExams(course.id)
      setExams(data)
    } catch (e) {
      console.error('Failed to load exams', e)
    }
  }

  const loadExistingCheatsheet = async () => {
    try {
      const data = await getCheatsheet(course.id)
      setCheatsheet(data)
    } catch (e) {
      // No cheatsheet yet — that's fine
    }
  }

  const handlePDFUpload = async (files) => {
    setError(null)
    setUploading(true)
    const fileArr = Array.from(files)

    try {
      await Promise.all(
        fileArr.map(f => uploadExam(f, course.id, f.name.replace('.pdf', '')))
      )
      await loadExams()
    } catch (e) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const handleGenerate = async () => {
    setError(null)
    setGenerating(true)
    try {
      const result = await generateCheatsheet(course.id)
      setCheatsheet({ content: result.content, generated_at: new Date().toISOString() })
    } catch (e) {
      setError(e.message)
    } finally {
      setGenerating(false)
    }
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(cheatsheet.content)
  }

  const downloadAsMarkdown = () => {
    const blob = new Blob([cheatsheet.content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${course.name}-cheatsheet.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Upload Exams */}
      <div className="card">
        <h2 className="text-lg font-semibold text-text mb-1">Upload Past Exams</h2>
        <p className="text-muted text-sm mb-4">
          Upload PDF exams to help StudySync identify what topics are tested most.
        </p>
        <FileUpload
          onFile={handlePDFUpload}
          accept=".pdf"
          label="Drop PDF exams here"
          sublabel="Multiple files supported"
          disabled={uploading}
        />
        {uploading && (
          <div className="flex items-center gap-2 mt-3">
            <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            <span className="text-subtle text-sm">Uploading & extracting text...</span>
          </div>
        )}

        {exams.length > 0 && (
          <div className="mt-4">
            <p className="text-muted text-xs mb-2">Uploaded exams ({exams.length})</p>
            <div className="flex flex-wrap gap-2">
              {exams.map(e => (
                <span key={e.id} className="text-xs bg-overlay text-subtle px-3 py-1 rounded-full border border-highlight">
                  📄 {e.title}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Generate button */}
      <div className="card">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold text-text">Generate Cheatsheet</h2>
          {cheatsheet?.generated_at && (
            <span className="text-muted text-xs">
              Last generated {new Date(cheatsheet.generated_at).toLocaleDateString('en-US', {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </span>
          )}
        </div>
        <p className="text-muted text-sm mb-4">
          StudySync will analyze your lecture notes and exam history to build a prioritized, high-yield cheatsheet.
        </p>

        <button
          onClick={handleGenerate}
          disabled={generating || uploading}
          className="btn-primary w-full"
        >
          {generating ? GENERATING_STEPS[genStep] : cheatsheet ? 'Regenerate Cheatsheet' : 'Generate Cheatsheet'}
        </button>

        {generating && (
          <div className="flex items-center gap-2 mt-3">
            <div className="w-4 h-4 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            <span className="text-subtle text-sm animate-pulse">{GENERATING_STEPS[genStep]}</span>
          </div>
        )}

        {error && (
          <div className="mt-3 p-3 bg-love bg-opacity-10 border border-love rounded-lg text-love text-sm">
            {error}
          </div>
        )}
      </div>

      {/* Cheatsheet display */}
      {cheatsheet && !generating && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-text">Your Cheatsheet</h3>
            <div className="flex gap-2">
              <button onClick={copyToClipboard} className="btn-secondary text-sm py-1.5">
                Copy
              </button>
              <button onClick={downloadAsMarkdown} className="btn-secondary text-sm py-1.5">
                Download .md
              </button>
            </div>
          </div>

          <div className="bg-overlay rounded-lg p-5 prose-studysync max-h-[600px] overflow-y-auto">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {cheatsheet.content}
            </ReactMarkdown>
          </div>
        </div>
      )}

      {!cheatsheet && !generating && (
        <div className="text-center py-12 text-muted">
          <p className="text-4xl mb-3">📋</p>
          <p>No cheatsheet yet. Upload lecture notes and hit Generate.</p>
        </div>
      )}
    </div>
  )
}
