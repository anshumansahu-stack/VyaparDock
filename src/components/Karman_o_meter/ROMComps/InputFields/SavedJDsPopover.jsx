// FINAL v2.1 — "Select from Saved ▾" HEADER dropdown (Karman-o-Meter JD
// section; replaces the old focus-triggered bottom popover). Renders beside
// the "2 · Paste the job description" heading and lists the latest saved
// Vault JDs (up to 10, newest first — the first four are immediately visible,
// the rest behind a vertical scroll) for 1-click fill of the JD textarea.
// Self-contained open/close state; outside click / tap dismissal (the wrapper
// ref covers button + panel, so the toggle can never race the dismissal).
// Renders nothing while the bucket is empty.
import { useEffect, useRef, useState } from 'react'

const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString()
}

const twoLineExcerpt = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ')
    .slice(0, 160)

const SavedJDsPopover = ({ savedJDs = [], onSelect }) => {
  const wrapRef = useRef(null)
  const [open, setOpen] = useState(false)

  // Close on outside click / tap (event-handler setState only — the
  // react-hooks/set-state-in-effect rule never fires).
  useEffect(() => {
    if (!open) return undefined
    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
    }
  }, [open])

  const list = (Array.isArray(savedJDs) ? savedJDs : []).slice(0, 10)
  if (list.length === 0) return null

  return (
    <div ref={wrapRef} className='relative'>
      <button
        type='button'
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup='listbox'
        aria-expanded={open}
        className='inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/30 hover:text-indigo-100'
      >
        💼 Select from Saved {open ? '▴' : '▾'}
      </button>
      {open && (
        <div
          role='listbox'
          aria-label='Saved job descriptions'
          className='animate-scale-in absolute right-0 top-full z-40 mt-2 max-h-72 w-80 overflow-y-auto no-scrollbar rounded-2xl border border-indigo-400/30 bg-slate-900/95 p-2 shadow-2xl shadow-black/60 backdrop-blur-md'
        >
          <p className='px-2 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200/70'>
            💼 Saved JDs — 1-click fill ({list.length})
          </p>
          {list.map((jd) => (
            <button
              key={jd.id}
              type='button'
              role='option'
              aria-selected='false'
              onClick={() => {
                onSelect?.(String(jd?.text || ''))
                setOpen(false)
              }}
              className='flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10'
            >
              <span className='flex items-center justify-between gap-2'>
                <span className='truncate text-xs font-bold text-white'>
                  {jd.title || 'Untitled JD'}
                  {jd.company ? <span className='font-semibold text-indigo-200'> · {jd.company}</span> : null}
                </span>
                <span className='shrink-0 text-[10px] text-white/40'>{formatWhen(jd.updatedAt)}</span>
              </span>
              <span className='line-clamp-2 text-[11px] leading-snug text-white/50'>
                {twoLineExcerpt(jd.text)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default SavedJDsPopover