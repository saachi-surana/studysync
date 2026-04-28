import { useState, useEffect } from 'react'
import Transcribe from './pages/Transcribe'
import Cheatsheet from './pages/Cheatsheet'
import Quiz from './pages/Quiz'
import Practice from './pages/Practice'
import { getCourses, createCourse, deleteCourse } from './api'

const TABS = [
  { key: 'lectures', label: 'Lectures', icon: '🎙️' },
  { key: 'cheatsheet', label: 'Cheatsheet', icon: '📋' },
  { key: 'quiz', label: 'Quiz', icon: '🧠' },
  { key: 'practice', label: 'Practice', icon: '📝' },
]

function Sidebar({ courses, selectedId, onSelect, onNew, onDelete }) {
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [creating, setCreating] = useState(false)

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      await onNew(newName.trim())
      setNewName('')
      setAdding(false)
    } finally {
      setCreating(false)
    }
  }

  return (
    <aside className="w-64 min-h-screen bg-surface border-r border-highlight flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-highlight">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-pine flex items-center justify-center text-base font-bold text-white text-sm">
            S
          </div>
          <div>
            <h1 className="text-text font-bold text-base leading-none">StudySync</h1>
            <p className="text-muted text-xs mt-0.5">Local AI Study Assistant</p>
          </div>
        </div>
      </div>

      {/* Courses */}
      <div className="flex-1 overflow-y-auto py-3">
        <div className="px-4 mb-2 flex items-center justify-between">
          <span className="text-muted text-xs font-semibold uppercase tracking-wider">Courses</span>
        </div>

        {courses.length === 0 && !adding && (
          <p className="px-4 text-muted text-xs py-2">No courses yet.</p>
        )}

        <nav className="flex flex-col gap-0.5 px-2">
          {courses.map(c => (
            <div
              key={c.id}
              className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors
                ${selectedId === c.id ? 'bg-highlight text-text' : 'text-subtle hover:bg-overlay hover:text-text'}`}
              onClick={() => onSelect(c)}
            >
              <span className="text-sm truncate">{c.name}</span>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(c.id) }}
                className="opacity-0 group-hover:opacity-100 text-muted hover:text-love transition-all ml-1 text-xs"
                title="Delete course"
              >
                ✕
              </button>
            </div>
          ))}
        </nav>

        {/* Add course form */}
        {adding ? (
          <form onSubmit={handleCreate} className="px-3 mt-2">
            <input
              autoFocus
              className="input w-full text-sm mb-2"
              placeholder="Course name"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              disabled={creating}
            />
            <div className="flex gap-2">
              <button type="submit" disabled={creating || !newName.trim()} className="btn-primary flex-1 text-sm py-1.5">
                {creating ? '...' : 'Add'}
              </button>
              <button type="button" onClick={() => setAdding(false)} className="btn-secondary text-sm py-1.5">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="mx-3 mt-2 w-[calc(100%-1.5rem)] text-sm text-muted hover:text-text border border-dashed border-highlight hover:border-muted rounded-lg py-2.5 transition-colors"
          >
            + New Course
          </button>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-highlight">
        <p className="text-muted text-xs">Powered by Whisper + Ollama</p>
        <p className="text-muted text-xs">100% local. No API costs.</p>
      </div>
    </aside>
  )
}

export default function App() {
  const [courses, setCourses] = useState([])
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [activeTab, setActiveTab] = useState('lectures')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadCourses()
  }, [])

  const loadCourses = async () => {
    try {
      const data = await getCourses()
      setCourses(data)
      if (data.length > 0 && !selectedCourse) {
        setSelectedCourse(data[0])
      }
    } catch (e) {
      console.error('Failed to load courses', e)
    } finally {
      setLoading(false)
    }
  }

  const handleNewCourse = async (name) => {
    const course = await createCourse(name)
    setCourses(prev => [course, ...prev])
    setSelectedCourse(course)
    setActiveTab('lectures')
  }

  const handleDeleteCourse = async (id) => {
    if (!confirm('Delete this course and all its data?')) return
    await deleteCourse(id)
    setCourses(prev => prev.filter(c => c.id !== id))
    if (selectedCourse?.id === id) {
      const remaining = courses.filter(c => c.id !== id)
      setSelectedCourse(remaining[0] || null)
    }
  }

  const handleSelectCourse = (course) => {
    setSelectedCourse(course)
    setActiveTab('lectures')
  }

  const renderPage = () => {
    if (!selectedCourse) return null
    switch (activeTab) {
      case 'lectures':   return <Transcribe course={selectedCourse} />
      case 'cheatsheet': return <Cheatsheet course={selectedCourse} />
      case 'quiz':       return <Quiz course={selectedCourse} />
      case 'practice':   return <Practice course={selectedCourse} />
      default:           return null
    }
  }

  return (
    <div className="flex min-h-screen bg-base">
      <Sidebar
        courses={courses}
        selectedId={selectedCourse?.id}
        onSelect={handleSelectCourse}
        onNew={handleNewCourse}
        onDelete={handleDeleteCourse}
      />

      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {selectedCourse ? (
          <>
            {/* Header */}
            <header className="px-8 py-5 border-b border-highlight bg-surface">
              <h2 className="text-xl font-bold text-text">{selectedCourse.name}</h2>

              {/* Tabs */}
              <div className="flex gap-6 mt-4">
                {TABS.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-1.5 pb-2 text-sm transition-all duration-150
                      ${activeTab === tab.key ? 'tab-active' : 'tab-inactive'}`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </header>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-8 py-6">
              <div className="max-w-3xl mx-auto">
                {renderPage()}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4">
            {loading ? (
              <div className="w-8 h-8 border-2 border-pine border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <div className="text-6xl">📚</div>
                <h2 className="text-2xl font-bold text-text">Welcome to StudySync</h2>
                <p className="text-muted max-w-sm">
                  Create a course in the sidebar to get started. Upload lectures, generate cheatsheets, and practice with AI-generated quizzes.
                </p>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
