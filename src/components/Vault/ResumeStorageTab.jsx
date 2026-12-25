// FINAL v2 — Tab 2: Resume Storage (up to 10 saved create_resume snapshots).
// Each card renders an AUTHENTIC miniature A4 preview — the REAL v1
// Page/DataContext components inside a scaled-down, pointer-events-none
// thumbnail frame (the same live-preview pattern QuickCraft uses) — with
// smooth hover elevation/glow revealing the resume label, template badge,
// last-updated timestamp, "Load into Editor →" and a Delete icon button.
// CONTEXT-AWARE "+ Create Blank Resume" action card (top/first slot):
// rendered ONLY for Create Resume flow arrivals (mode=create / the
// fromCreateResume router state); direct /vault visits show strictly the
// stored grid (+ an informative empty state when 0 resumes are saved).
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { DataContext } from '../Create_Resume/DataContext'
import Page from '../Create_Resume/PagePreview/PageComponent/Page'
import { PREVIEW_FORM_STEPS } from '../QuickCraftWorkspace/canvasModel'

// Thumbnail geometry: the live A4 sheet is 794 × 1123 px @96dpi; every card
// renders it at a fixed 200 px width (scale 200/794) inside an exactly
// matching frame — crisp, uniform miniature previews with zero layout math.
const THUMB_WIDTH = 200
const THUMB_HEIGHT = 283
const THUMB_SCALE = THUMB_WIDTH / 794

const TEMPLATE_LABELS = {
  classic: 'Classic Serif',
  modern: 'Modern Teal',
  minimal: 'Executive Minimal',
}

const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

const ResumeThumbCard = ({ resume, deleting, onDelete, onLoad, onLoadQuickCraft, onRename }) => {
  // Purification — the atomic unit's filename is `title` (legacy items fall
  // back to `label`); inline rename (✎) PATCHes the title in place.
  const displayTitle = resume.title || resume.label || 'Untitled resume'
  const [renaming, setRenaming] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const startRename = () => {
    setDraftTitle(displayTitle === 'Untitled resume' ? '' : displayTitle)
    setRenaming(true)
  }
  const submitRename = () => {
    setRenaming(false)
    const next = draftTitle.trim()
    if (next && next !== displayTitle) onRename?.(resume, next)
  }
  // The preview context mirrors the builder's DataContext contract (the
  // QuickCraft canvas pattern): currentIndex -1 ⇒ purely data-driven rendering.
  const previewContext = useMemo(
    () => ({
      liveData: resume.resumeData || {},
      isPrinting: false,
      selectedTemplate: resume.template || 'classic',
      currentIndex: -1,
      totalSteps: PREVIEW_FORM_STEPS.length,
      FORM_STEPS: PREVIEW_FORM_STEPS,
    }),
    [resume]
  )
  return (
    <article className='group relative flex w-[216px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-indigo-950/60 hover:ring-2 hover:ring-indigo-400/50'>
      <div
        className='relative self-center overflow-hidden bg-white'
        style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT }}
      >
        <div
          className='pointer-events-none absolute left-0 top-0 origin-top-left'
          style={{ width: 794, height: 1123, transform: `scale(${THUMB_SCALE})` }}
        >
          <DataContext.Provider value={previewContext}>
            <Page className='h-full! min-h-0! overflow-hidden!' />
          </DataContext.Provider>
        </div>
        {/* Hover overlay — the ONLY pointer-interactive layer of the card */}
        <div className='absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/80 p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100'>
          <p className='line-clamp-2 text-center text-xs font-bold text-white' title={displayTitle}>
            {displayTitle}
          </p>
          <span className='rounded-full border border-indigo-300/50 bg-indigo-500/25 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-100'>
            {TEMPLATE_LABELS[resume.template] || resume.template || 'classic'}
          </span>
          <span className='text-[10px] text-white/50'>{formatWhen(resume.updatedAt)}</span>
          {/* Purification — DUAL load actions: the canonical JSON snapshot
              opens in either builder (the QuickCraft load marks the matching
              vault bubbles active and preserves any manual edits). */}
          <div className='mt-1 flex flex-col items-stretch gap-1.5'>
            <button
              type='button'
              onClick={() => onLoad(resume)}
              className='cursor-pointer rounded-full border border-teal-400/50 bg-teal-500/25 px-3 py-1.5 text-[11px] font-bold text-teal-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-500/40'
            >
              Load into Editor →
            </button>
            <button
              type='button'
              onClick={() => onLoadQuickCraft(resume)}
              className='cursor-pointer rounded-full border border-indigo-300/50 bg-indigo-500/25 px-3 py-1.5 text-[11px] font-bold text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/40'
            >
              Load into QuickCraft →
            </button>
            <button
              type='button'
              onClick={() => onDelete(resume.id)}
              disabled={deleting}
              aria-label={`Delete saved resume ${resume.label || ''}`}
              title='Delete this saved resume'
              className='cursor-pointer self-center rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:bg-rose-500/35 disabled:opacity-50'
            >
              {deleting ? '…' : '🗑 Delete'}
            </button>
          </div>
        </div>
      </div>
      <div className='flex items-center justify-between gap-2 px-3 py-2'>
        {renaming ? (
          <input
            autoFocus
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={submitRename}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                submitRename()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                setRenaming(false)
              }
            }}
            aria-label='Rename this saved resume'
            placeholder='Filename…'
            className='min-w-0 flex-1 rounded border border-white/20 bg-slate-900/70 px-1.5 py-0.5 text-xs font-bold text-white outline-none'
          />
        ) : (
          <button
            type='button'
            onClick={startRename}
            title={`Rename "${displayTitle}"`}
            className='group/rename min-w-0 flex-1 cursor-pointer truncate text-left text-xs font-bold text-white/85 transition-colors hover:text-white'
          >
            {displayTitle} <span aria-hidden='true' className='text-white/40 group-hover/rename:text-white/70'>✎</span>
          </button>
        )}
        <span className='shrink-0 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/55'>
          {TEMPLATE_LABELS[resume.template] || resume.template || 'classic'}
        </span>
      </div>
    </article>
  )
}

const ResumeStorageTab = ({ resumes, showCreateBlank, onDelete, onLoad, onLoadQuickCraft, onRename, deletingId }) => {
  const navigate = useNavigate()
  const list = Array.isArray(resumes) ? resumes : []
  return (
    <section className='flex flex-col gap-4'>
      <header className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-[Poppins] text-lg font-bold text-white'>📄 Resume Storage</h2>
        <span className='rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-white/60'>
          {list.length} / 10 saved
        </span>
      </header>

      {/* CONTEXT-AWARE action card — ONLY for Create Resume flow arrivals */}
      {showCreateBlank && (
        <div className='flex flex-col gap-3 rounded-2xl border border-indigo-400/40 bg-gradient-to-br from-indigo-500/20 via-slate-800/60 to-purple-500/20 p-5'>
          <div>
            <h3 className='font-[Poppins] text-base font-bold text-white'>＋ Create Blank Resume</h3>
            <p className='mt-1 text-xs leading-relaxed text-white/60'>
              Start a fresh resume — or continue any saved snapshot from the grid
              below with one click.
            </p>
          </div>
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              // Phase 1 — /edit_resume is the canonical builder route (the
              // legacy /create_resume keeps resolving via the redirect).
              onClick={() => navigate('/edit_resume')}
              className='cursor-pointer rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20'
            >
              📝 Blank Manual Builder
            </button>
            <button
              type='button'
              onClick={() => navigate('/quick_craft')}
              className='cursor-pointer rounded-full border border-indigo-300/50 bg-indigo-500/25 px-4 py-2 text-xs font-bold text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/40'
            >
              ⚡ QuickCraft Visual Builder
            </button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className='rounded-2xl border border-dashed border-white/15 bg-white/5 p-8 text-center'>
          <p className='text-2xl' aria-hidden='true'>🗂️</p>
          <p className='mt-2 text-sm font-bold text-white/70'>No resumes saved yet</p>
          <p className='mx-auto mt-1 max-w-md text-xs leading-relaxed text-white/45'>
            Build one in QuickCraft or the Manual Builder, then hit 💾 Save to
            Vault (Max 10) in the editor — your tailored snapshots appear here as
            live A4 thumbnails.
          </p>
        </div>
      ) : (
        <div className='flex flex-wrap gap-4'>
          {list.map((resume) => (
            <ResumeThumbCard
              key={resume.id}
              resume={resume}
              deleting={deletingId === resume.id}
              onDelete={onDelete}
              onLoad={onLoad}
              onLoadQuickCraft={onLoadQuickCraft}
              onRename={onRename}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default ResumeStorageTab