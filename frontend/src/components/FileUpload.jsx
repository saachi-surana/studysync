import { useRef, useState } from 'react'

export default function FileUpload({ onFile, accept, label, sublabel, disabled }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    if (disabled) return
    const files = e.dataTransfer.files
    if (files.length > 0) onFile(files)
  }

  const handleChange = (e) => {
    if (e.target.files.length > 0) onFile(e.target.files)
    e.target.value = ''
  }

  return (
    <div
      className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer
        ${dragging ? 'border-pine bg-pine bg-opacity-10' : 'border-highlight hover:border-muted'}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
      />

      <div className="flex flex-col items-center gap-3">
        <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors
          ${dragging ? 'bg-pine bg-opacity-20' : 'bg-overlay'}`}>
          <svg className={`w-7 h-7 ${dragging ? 'text-pine' : 'text-muted'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
        </div>

        <div>
          <p className="text-text font-medium">{label || 'Drop file here or click to upload'}</p>
          {sublabel && <p className="text-muted text-sm mt-1">{sublabel}</p>}
        </div>
      </div>
    </div>
  )
}
