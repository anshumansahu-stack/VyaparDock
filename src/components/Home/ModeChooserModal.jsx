import { useNavigate } from 'react-router'

// Subphase 2A — Home "Create Resume" mode chooser. Styled after the
// KarmanResultsPage Enhancement Mode Selector (dark glassmorphic modal,
// animate-backdrop-fade backdrop + animate-scale-in panel, ✕ close +
// backdrop-click dismissal): QuickCraft (visual) vs Manual Builder
// (step-by-step). The Manual option navigates to the bare /edit_resume
// route (Phase 1 rename — the legacy /create_resume redirects here), whose
// index redirect lands on /edit_resume/personal_details —
// FINAL v2.1: no startup dialog; the builder hydrates blank (saved resumes
// load from Master Vault → Resume Storage).

const ModeChooserModal = ({ open, onClose }) => {
  const navigate = useNavigate()

  if (!open) return null

  // Phase 6 (Task 3) — the Manual Builder leg carries
  // `state: { source: 'home_create' }` so /edit_resume can render the
  // contextual "Load from Saved Resumes" quick-action above the live paper.
  // The state is passed ONLY from this Homepage flow — /vault, /quick_craft
  // and /karman_o_meter handoffs never set it.
  const go = (path, state) => {
    onClose?.()
    navigate(path, state ? { state } : undefined)
  }

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center p-4'
      role='dialog'
      aria-modal='true'
      aria-label='Create resume mode chooser'
    >
      <div
        className='animate-backdrop-fade absolute inset-0 bg-black/70 backdrop-blur-sm'
        onClick={onClose}
      />
      <div className='animate-scale-in relative w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-7'>
        <button
          type='button'
          onClick={onClose}
          aria-label='Close mode chooser'
          className='absolute right-4 top-4 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/60 transition-all duration-200 hover:bg-white/10 hover:text-white'
        >
          ✕
        </button>

        <h2 className='font-[Poppins] text-xl font-bold text-white'>Create your resume</h2>
        <p className='mt-1 text-sm text-white/55'>
          Choose how you want to build it — you can switch modes anytime.
        </p>

        <div className='mt-5 flex flex-col gap-3'>
          {/* Option A — QuickCraft (highlighted visual mode) */}
          <button
            type='button'
            onClick={() => go('/quick_craft')}
            className='group relative flex flex-col gap-1.5 rounded-2xl border border-indigo-400/40 bg-gradient-to-br from-indigo-500/20 via-slate-800/60 to-purple-500/20 p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-indigo-300/60 hover:shadow-lg hover:shadow-indigo-950/40 active:scale-[0.99]'
          >
            <span className='flex flex-wrap items-center gap-2'>
              <span className='inline-flex items-center rounded-full border border-indigo-300/50 bg-indigo-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-indigo-200'>
                ⚡ Visual
              </span>
              <span className='font-[Poppins] text-base font-bold text-white'>QuickCraft</span>
            </span>
            <span className='text-xs leading-relaxed text-white/60 md:text-[13px]'>
              Assemble your CV visually by dragging saved skills &amp; projects
              onto an A4 sheet.
            </span>
          </button>

          {/* Option B — Manual Builder */}
          <button
            type='button'
            onClick={() => go('/edit_resume', { source: 'home_create' })}
            className='flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-white/5 p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10 active:scale-[0.99]'
          >
            <span className='font-[Poppins] text-base font-bold text-white'>Manual Builder</span>
            <span className='text-xs leading-relaxed text-white/60 md:text-[13px]'>
              Build or edit your resume step-by-step from scratch or load
              previous progress.
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default ModeChooserModal