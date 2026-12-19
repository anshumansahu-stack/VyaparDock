// FINAL v2 — password-manager-style JD autofill popover (Karman-o-Meter).
// Focusing the JD textarea (when savedJDs.length > 0) opens this clean inline
// panel listing the LATEST saved Vault JDs — each option shows the derived
// Role/Company title, date and a 2-line excerpt — for 1-click fill. Closes
// on selection / outside click / ✕.
import { useEffect, useRef } from 'react'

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

const SavedJDsPopover = ({ savedJDs, onSelect, onClose }) => {
  const panelRef = useRef(null)

  // Close on outside click / tap (event-handler setState only — the
  // react-hooks/set-state-in-effect rule never fires).
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        onClose?.()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
    }
  }, [onClose])

  const latest = (Array.isArray(savedJDs) ? savedJDs : []).slice(0, 5)

  return (
    <div
      ref={panelRef}
      className='animate-scale-in absolute left-0 right-0 top-full z-40 mt-2 max-h-72 overflow-y-auto no-scrollbar rounded-2xl border border-indigo-400/30 bg-slate-900/95 p-2 shadow-2xl shadow-black/60 backdrop-blur-md'
      role='listbox'
      aria-label='Saved job descriptions'
    >
      <div className='flex items-center justify-between gap-2 px-2 pb-1 pt-1'>
        <p className='text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200/70'>
          💼 Saved JDs — 1-click fill
        </p>
        <button
          type='button'
          onClick={onClose}
          aria-label='Close saved JDs popover'
          className='cursor-pointer rounded-full border border-white/10 bg-white/5 px-1.5 text-[10px] font-bold text-white/60 transition-colors hover:bg-white/10 hover:text-white'
        >
          ✕
        </button>
      </div>
      {latest.map((jd) => (
        <button
          key={jd.id}
          type='button'
          role='option'
          aria-selected='false'
          onClick={() => onSelect?.(String(jd?.text || ''))}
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
  )
}

export default SavedJDsPopover