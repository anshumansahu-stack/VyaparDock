import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

// Subphase 2A — Navbar "Create Resume" dropdown: the two resume-building
// modes (QuickCraft visual builder + Manual step-by-step builder).
// • Hover opens/closes on desktop only (pointerType 'mouse' guard, so touch
//   taps never double-fire through the click toggle on mobile).
// • Click / tap toggles the menu — mobile friendly.
// • Closes on outside click / tap and on every route change.
// • Trigger mirrors the Navbutton active theme while on /quick_craft or
//   /edit_resume (Phase 1 rename — /create_resume still resolves via the
//   legacy redirect), so the dropdown reads as a first-class navbar link.

// FINAL v2 — the navbar Create Resume entry routes signed-in users to Vault
// Resume Storage (/vault?tab=resumes&mode=create): the "+ Create Blank Resume"
// action card (Blank Manual / QuickCraft) opens from there, alongside the
// saved-resume grid. QuickCraft keeps a direct option here (and lives inside
// the Create Blank flow); the Manual builder stays a direct option too.
const MODE_OPTIONS = [
  {
    icon: '🗂️',
    name: 'Resume Storage',
    path: '/vault?tab=resumes&mode=create',
    blurb: 'Continue a saved resume or start blank',
  },
  {
    icon: '⚡',
    name: 'QuickCraft',
    path: '/quick_craft',
    blurb: 'Visual tap-to-drop CV builder',
  },
  {
    icon: '📝',
    name: 'Manual',
    path: '/edit_resume',
    blurb: 'Step-by-step resume studio',
  },
]

const CreateResumeDropdown = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const containerRef = useRef(null)
  const [open, setOpen] = useState(false)

  // Phase 1 — /edit_resume is canonical; /create_resume still lights the
  // trigger during the brief legacy-redirect moment.
  const isActive =
    location.pathname.startsWith('/edit_resume') ||
    location.pathname.startsWith('/create_resume') ||
    location.pathname.startsWith('/quick_craft')

  // Close on every route change (covers menu clicks, back/forward, etc.).
  // Render-phase adjustment — React's documented "resetting state when a
  // prop changes" pattern — instead of an effect, so there is no cascading
  // setState render (react-hooks/set-state-in-effect) and the menu can never
  // survive a navigation.
  const [prevPathname, setPrevPathname] = useState(location.pathname)
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname)
    setOpen(false)
  }

  // Close on outside click / tap while open.
  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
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

  const go = (path) => {
    setOpen(false)
    navigate(path)
  }

  // Same two themes as Navbutton (active / idle) for visual consistency.
  const triggerClasses = isActive
    ? 'font-[Braah_One] text-[2.5vh] text-black bg-indigo-100 px-2 py-1 rounded-t-xl'
    : 'font-[Braah_One] text-[2.3vh] text-indigo-100 py-1 px-2 rounded-t-xl hover:scale-105 origin-bottom transition-all hover:bg-indigo-100/20 text-center'

  return (
    <div
      ref={containerRef}
      className='relative w-[12vw]'
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setOpen(false)
      }}
    >
      <button
        type='button'
        aria-haspopup='true'
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`${triggerClasses} w-full whitespace-nowrap`}
      >
        Create Resume {open ? '▴' : '▾'}
      </button>

      {open && (
        <div className='animate-scale-in absolute right-0 top-full z-50 mt-1 w-64 origin-top-right rounded-2xl border border-white/10 bg-slate-900/95 p-2 shadow-2xl shadow-black/60 backdrop-blur-md'>
          {MODE_OPTIONS.map((option) => {
            const optionActive = location.pathname.startsWith(option.path)
            return (
              <button
                key={option.path}
                type='button'
                onClick={() => go(option.path)}
                className={
                  'flex w-full flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left transition-all duration-200 ease-out ' +
                  (optionActive
                    ? 'bg-indigo-100/20 text-indigo-100'
                    : 'text-white/85 hover:bg-white/10 hover:text-white')
                }
              >
                <span className='font-[Braah_One] text-sm'>
                  {option.icon} {option.name}
                </span>
                <span className='text-[11px] leading-snug text-white/45'>{option.blurb}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default CreateResumeDropdown