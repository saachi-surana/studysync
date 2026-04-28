import { useState, useEffect } from 'react'
import Transcribe from './pages/Transcribe'
import Cheatsheet from './pages/Cheatsheet'
import Quiz from './pages/Quiz'
import Practice from './pages/Practice'
import GapAnalysis from './pages/GapAnalysis'
import Schedule from './pages/Schedule'
import WeakAreas from './pages/WeakAreas'
import ConceptExplainer from './components/ConceptExplainer'
import { getCourses, createCourse, deleteCourse, lookupCourse } from './api'

const TABS = [
  { key: 'lectures',   label: 'Lectures',   icon: '🎙️' },
  { key: 'cheatsheet', label: 'Cheatsheet', icon: '📋' },
  { key: 'quiz',       label: 'Quiz',       icon: '🧠' },
  { key: 'practice',   label: 'Practice',   icon: '📝' },
  { key: 'gaps',       label: 'Gap Analysis', icon: '🔍' },
  { key: 'schedule',   label: 'Study Plan', icon: '📅' },
  { key: 'weak',       label: 'Weak Areas', icon: '⚠' },
]

function Sidebar({ courses, selectedId, onSelect, onNew, onDelete }) {
  const [newName, setNewName] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [adding, setAdding] = useState(false)
  const [creating, setCreating] = useState(false)
  const [lookupData, setLookupData] = useState(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [autoFilled, setAutoFilled] = useState(false)

  const resetForm = () => {
    setNewName('')
    setCourseCode('')
    setLookupData(null)
    setAutoFilled(false)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      await onNew(newName.trim(), courseCode.trim() || null, lookupData)
      resetForm()
      setAdding(false)
    } finally {
      setCreating(false)
    }
  }

  const handleCodeBlur = async () => {
    const code = courseCode.trim()
    if (!code) return
    setLookupLoading(true)
    setLookupData(null)
    setAutoFilled(false)
    try {
      const data = await lookupCourse(code)
      if (data.title) {
        setLookupData(data)
        if (!newName.trim()) {
          setNewName(data.title)
          setAutoFilled(true)
        }
      }
    } catch {
      // lookup is optional
    } finally {
      setLookupLoading(false)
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
          <form onSubmit={handleCreate} className="px-3 mt-2 flex flex-col gap-2">
            <div>
              <input
                autoFocus
                className="input w-full text-sm"
                placeholder="Course name"
                value={newName}
                onChange={e => { setNewName(e.target.value); setAutoFilled(false) }}
                disabled={creating}
              />
              {autoFilled && (
                <p className="text-pine text-xs mt-1 flex items-center gap-1">
                  <span>✦</span> Auto-filled from UW catalog
                </p>
              )}
            </div>

            <div>
              <input
                className="input w-full text-sm"
                placeholder="UW Course Code (e.g. CSE 332)"
                value={courseCode}
                onChange={e => setCourseCode(e.target.value.toUpperCase())}
                onBlur={handleCodeBlur}
                disabled={creating || lookupLoading}
              />
            </div>

            {lookupLoading && (
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 border border-pine border-t-transparent rounded-full animate-spin flex-shrink-0" />
                <span className="text-muted text-xs">Looking up course...</span>
              </div>
            )}

            {lookupData && !lookupLoading && (
              <div className="p-2.5 bg-overlay border border-pine border-opacity-40 rounded-lg">
                <p className="text-pine text-xs font-semibold mb-1.5 flex items-center gap-1">
                  <span>✦</span> Course info from UW catalog
                </p>
                {lookupData.credits && (
                  <p className="text-muted text-xs mb-1">{lookupData.credits} credits</p>
                )}
                {lookupData.description && (
                  <p className="text-subtle text-xs leading-relaxed line-clamp-3">
                    {lookupData.description}
                  </p>
                )}
                {lookupData.prerequisites && (
                  <p className="text-muted text-xs mt-1.5 italic line-clamp-2">
                    {lookupData.prerequisites}
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button type="submit" disabled={creating || !newName.trim()} className="btn-primary flex-1 text-sm py-1.5">
                {creating ? '...' : 'Add'}
              </button>
              <button type="button" onClick={() => { resetForm(); setAdding(false) }} className="btn-secondary text-sm py-1.5">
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
  // topicFocus: when WeakAreas asks to practice a topic, switch to quiz tab with this set
  const [topicFocus, setTopicFocus] = useState(null)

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

  const handleNewCourse = async (name, courseCode, lookupData) => {
    const course = await createCourse(
      name,
      courseCode || null,
      lookupData?.description || null,
      lookupData?.credits || null,
    )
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
    setTopicFocus(null)
  }

  const handlePracticeTopic = (topic) => {
    setTopicFocus(topic)
    setActiveTab('quiz')
  }

  const renderPage = () => {
    if (!selectedCourse) return null
    switch (activeTab) {
      case 'lectures':   return <Transcribe course={selectedCourse} />
      case 'cheatsheet': return <Cheatsheet course={selectedCourse} />
      case 'quiz':
        return (
          <Quiz
            course={selectedCourse}
            topicFocus={topicFocus}
            onClearTopic={() => setTopicFocus(null)}
          />
        )
      case 'practice':   return <Practice course={selectedCourse} />
      case 'gaps':       return <GapAnalysis course={selectedCourse} />
      case 'schedule':   return <Schedule course={selectedCourse} />
      case 'weak':
        return (
          <WeakAreas
            course={selectedCourse}
            onPracticeTopic={handlePracticeTopic}
          />
        )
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
              <h2 className="text-xl font-bold text-text mb-3">{selectedCourse.name}</h2>

              {/* Concept Explainer — always visible when a course is selected */}
              <div className="mb-4">
                <ConceptExplainer course={selectedCourse} />
              </div>

              {/* Tabs */}
              <div className="flex gap-6 overflow-x-auto">
                {TABS.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-1.5 pb-2 text-sm transition-all duration-150 whitespace-nowrap shrink-0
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
