// Subphase 2D/2E-polish — QuickCraft right column (w-2/3): the toolbar (live
// page-count badge, 3-template selector, 5-step undo/redo, Garud auto-pick
// trigger, Clear Canvas and the Proceed-to-Editor CTA), the live A4 canvas
// rendering the assembled create_resume JSON through the REAL v1
// Page/DataContext components — the white paper scrolls SMOOTHLY inside its
// bounded A4 viewport (overflow-y-auto + scroll-smooth) so overflowing content
// is inspectable without clipping or locking the outer layout — and the
// placed-item manifest tray (reorder arrows + remove chips per section).
// Subphase 2E: the native HTML5 drag-and-drop mechanics are GONE — bubbles
// are placed/removed by tapping (see QuickCraftPalette/Workspace toggleBubble).
import { useMemo } from 'react'
import { DataContext } from '../Create_Resume/DataContext'
import Page from '../Create_Resume/PagePreview/PageComponent/Page'
import {
  PREVIEW_FORM_STEPS,
  QUICK_CRAFT_SECTIONS,
  QUICK_CRAFT_TEMPLATES,
  SECTION_BUBBLE_STYLES,
} from './canvasModel'

const QuickCraftCanvas = ({
  canvas,
  draft,
  allById,
  template,
  pageCount,
  sheetWrapRef,
  canUndo,
  canRedo,
  onTemplateChange,
  onUndo,
  onRedo,
  onClear,
  onProceed,
  onSaveResume,
  savingResume,
  garudBusy,
  onGarud,
  onRemovePlaced,
  onMovePlaced,
}) => {
  // The preview context mirrors the builder's DataContext contract: Page reads
  // { isPrinting, selectedTemplate }; the six section components read
  // { liveData, currentIndex, FORM_STEPS }. currentIndex -1 ⇒ purely
  // data-driven rendering (no step gating), so dropped bubbles appear live.
  const previewContext = useMemo(
    () => ({
      liveData: draft,
      isPrinting: false,
      selectedTemplate: template,
      currentIndex: -1,
      totalSteps: PREVIEW_FORM_STEPS.length,
      FORM_STEPS: PREVIEW_FORM_STEPS,
    }),
    [draft, template],
  )

  const canvasIsEmpty =
    !canvas.image &&
    QUICK_CRAFT_SECTIONS.every((section) => (canvas[section.key] || []).length === 0)

  const overflow = pageCount > 1

  return (
    <div className='flex h-full min-h-0 flex-col'>
      {/* ---- Toolbar ---- */}
      <div className='flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2 backdrop-blur-sm'>
        <span
          className={
            'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ' +
            (overflow
              ? pageCount >= 3
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
              : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200')
          }
          title={overflow ? 'The rendered A4 content exceeds one page' : 'Everything fits on one A4 page'}
        >
          {overflow ? `⚠ Overflow: ${pageCount} Pages` : 'Page 1 of 1'}
        </span>

        <div
          className='flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/60 px-1.5 py-1'
          role='group'
          aria-label='Resume template selector'
        >
          {QUICK_CRAFT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type='button'
              aria-pressed={template === tpl.id}
              onClick={() => onTemplateChange(tpl.id)}
              className={
                'cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all duration-200 ' +
                (template === tpl.id
                  ? 'bg-teal-500/25 text-teal-100 ring-1 ring-teal-400/50'
                  : 'text-white/55 hover:bg-white/10 hover:text-white')
              }
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <span className='flex-1' />

        <button
          type='button'
          onClick={onUndo}
          disabled={!canUndo}
          title='Undo (Ctrl+Z) — last 5 canvas steps'
          aria-label='Undo'
          className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 transition-all hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35'
        >
          ↶ Undo
        </button>
        <button
          type='button'
          onClick={onRedo}
          disabled={!canRedo}
          title='Redo (Ctrl+Y)'
          aria-label='Redo'
          className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 transition-all hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35'
        >
          ↷ Redo
        </button>
        <button
          type='button'
          onClick={onGarud}
          disabled={garudBusy}
          title={garudBusy ? 'Garud is processing a JD — wait for the canvas to populate' : undefined}
          className='cursor-pointer rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/35 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0'
        >
          {garudBusy ? (
            <span className='inline-flex items-center gap-1.5'>
              <span className='h-3 w-3 animate-spin rounded-full border-2 border-emerald-200/40 border-t-emerald-200' />
              Garud AI…
            </span>
          ) : (
            '✨ Garud JD Auto-Pick'
          )}
        </button>
        <button
          type='button'
          onClick={onClear}
          className='cursor-pointer rounded-full border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-500/25'
        >
          🧹 Clear Canvas
        </button>
        {/* FINAL v2.1 — "Save Resume": snapshots the assembled canvas draft +
            template into Vault Resume Storage (shared useSaveResumeToVault
            pipeline — label prompt, max 10, refreshVault badge sync). */}
        <button
          type='button'
          onClick={onSaveResume}
          disabled={savingResume}
          title='Snapshot this resume into Vault Resume Storage (max 10, newest first)'
          className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-300/50 bg-purple-500/25 px-3 py-1.5 text-[11px] font-bold text-purple-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-purple-500/40 disabled:pointer-events-none disabled:opacity-50'
        >
          {savingResume ? (
            <>
              <span className='h-3 w-3 animate-spin rounded-full border-2 border-purple-200/40 border-t-purple-200' />
              Saving…
            </>
          ) : (
            '💾 Save Resume'
          )}
        </button>
        <button
          type='button'
          onClick={onProceed}
          className='cursor-pointer rounded-full border border-indigo-300/50 bg-indigo-500/25 px-4 py-1.5 font-[Braah_One] text-[11px] text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/40'
        >
          Proceed to Editor →
        </button>
      </div>

      {/* ---- Live A4 canvas — FINAL v2.1 viewport-fitted layout: the toolbar
             above stays FIXED, this area is the scrollable page viewport
             (flex-1 min-h-0 overflow-y-auto) filling the full remaining column
             height. sheetWrapRef stays on the A4 wrapper so the workspace's
             overflow measurement (wrapper clientHeight = the page-box height)
             is unchanged. ---- */}
      <div className='no-scrollbar mt-3 w-full flex-1 min-h-0 overflow-y-auto scroll-smooth'>
        <div ref={sheetWrapRef} className='mx-auto w-full max-w-[794px]'>
          <div className='relative aspect-[794/1123] w-full overflow-hidden rounded-md bg-white shadow-2xl ring-2 ring-transparent'>
            <DataContext.Provider value={previewContext}>
              <Page className='h-full! min-h-0! overflow-y-auto! scroll-smooth!' />
            </DataContext.Provider>
            {canvasIsEmpty && (
              <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/70 p-6 text-center'>
                <span className='text-2xl' aria-hidden='true'>🎯</span>
                <p className='text-sm font-bold text-slate-700'>Tap palette bubbles to build your resume</p>
                <p className='max-w-[26rem] text-xs text-slate-500'>
                  Tap an available bubble to add it — Personal Details goes first,
                  then Education, Experience, Projects, Skills, POR and Achievements.
                  Tap a placed bubble (or the ✕ below) to remove it.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---- Placed-item manifest (reorder / remove) ---- */}
      <div className='mt-3 flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/60 p-3'>
        <span className='text-[10px] font-bold uppercase tracking-[0.18em] text-white/45'>
          Canvas manifest — reorder / remove
        </span>
        {canvasIsEmpty ? (
          <p className='text-[11px] text-white/35'>
            Nothing placed yet — every tapped bubble appears here for reordering or removal.
          </p>
        ) : (
          QUICK_CRAFT_SECTIONS.filter((section) => (canvas[section.key] || []).length > 0).map((section) => {
            const placed = canvas[section.key] || []
            return (
              <div key={section.key} className='flex flex-wrap items-center gap-1.5'>
                <span className='w-40 shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/50'>
                  {section.title}
                </span>
                {placed.map((id, index) => {
                  const bubble = allById[id]
                  return (
                    <span
                      key={id}
                      className={
                        'inline-flex items-center gap-1 rounded-full border bg-gradient-to-br px-2 py-1 text-[11px] font-semibold text-white ' +
                        SECTION_BUBBLE_STYLES[section.key]
                      }
                    >
                      <span className='max-w-[16rem] truncate'>{bubble?.title || 'Entry'}</span>
                      <button
                        type='button'
                        aria-label='Move earlier'
                        disabled={index === 0}
                        onClick={() => onMovePlaced(section.key, id, -1)}
                        className='cursor-pointer px-0.5 text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30'
                      >
                        ←
                      </button>
                      <button
                        type='button'
                        aria-label='Move later'
                        disabled={index === placed.length - 1}
                        onClick={() => onMovePlaced(section.key, id, 1)}
                        className='cursor-pointer px-0.5 text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30'
                      >
                        →
                      </button>
                      <button
                        type='button'
                        aria-label='Remove entry'
                        onClick={() => onRemovePlaced(section.key, id)}
                        className='cursor-pointer px-0.5 text-rose-200/80 transition-colors hover:text-rose-100'
                      >
                        ✕
                      </button>
                    </span>
                  )
                })}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default QuickCraftCanvas