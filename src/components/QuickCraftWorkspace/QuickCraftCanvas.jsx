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
import ActiveResumeBadge from '../Vault/ActiveResumeBadge'
import { allowClick } from '../../utils/clickGuard'
import {
  PREVIEW_FORM_STEPS,
  QUICK_CRAFT_SECTIONS,
  QUICK_CRAFT_TEMPLATES,
  SECTION_BUBBLE_STYLES,
  entryDisplayTitle,
} from './canvasModel'

const QuickCraftCanvas = ({
  canvas,
  draft,
  allById,
  template,
  overlays,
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
  onSaveAsResume,
  savingResume,
  garudBusy,
  onGarud,
  onRemovePlaced,
  onRemoveAdded,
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

  // Guardrail 1 (FINAL v2.1) — while Garud AI processes a JD, Save Resume /
  // Proceed / Clear are visually locked + tooltip-guarded. They use
  // aria-disabled (NOT the HTML disabled attribute) so spam clicks still
  // register with the click guard ("Yo, calm down! Too many clicks!") and the
  // handler early-returns catch anything that slips through.
  const garudLocked = Boolean(garudBusy)
  const lockedClasses = 'cursor-not-allowed opacity-50 saturate-50 hover:translate-y-0'

  return (
    <div className='flex flex-col'>
      {/* ---- Toolbar (sticky on desktop — the whole column scrolls) ----
           Purification — formal TWO-ROW layout: the single overflowing row is
           gone. Row 1 = status badge (left) + template switcher (right), zero
           truncation. Row 2 = canvas controls (left group: Undo · Redo ·
           full-label Garud AI · Clear Canvas · Save Resume) + the right-
           aligned primary "Proceed to Editor →" CTA. ---- */}
      <div className='rounded-2xl border border-white/10 bg-slate-900/95 px-3 py-2 backdrop-blur-md lg:sticky lg:top-0 lg:z-20'>
        {/* Row 1 — status & template selection */}
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex min-w-0 flex-wrap items-center gap-2'>
            <span
              className={
                'shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ' +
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
            {/* Purification — the active saved-resume "file" badge: filename
                (title) + atomic resumeId session indicator + inline rename.
                Renders NOTHING when no saved resume is open. */}
            <ActiveResumeBadge />
          </div>

          <div
            className='flex flex-wrap items-center justify-end gap-1 rounded-full border border-white/10 bg-slate-900/60 px-1.5 py-1'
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
                  'cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all duration-200 ' +
                  (template === tpl.id
                    ? 'bg-teal-500/25 text-teal-100 ring-1 ring-teal-400/50'
                    : 'text-white/55 hover:bg-white/10 hover:text-white')
                }
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2 — canvas controls & primary handoff */}
        <div className='mt-2 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2'>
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
          onClick={() => {
            if (!allowClick('qc-garud')) return
            if (garudBusy) return
            onGarud()
          }}
          aria-disabled={garudBusy ? 'true' : undefined}
          title={garudBusy ? 'Wait for Garud AI to finish processing' : undefined}
          className={
            'whitespace-nowrap rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/35 ' +
            (garudBusy ? `cursor-pointer ${lockedClasses}` : 'cursor-pointer')
          }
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
          onClick={() => {
            if (!allowClick('qc-clear')) return
            if (garudLocked) return
            onClear()
          }}
          aria-disabled={garudLocked ? 'true' : undefined}
          title={garudLocked ? 'Wait for Garud AI to finish processing' : undefined}
          className={
            'rounded-full border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-500/25 ' +
            (garudLocked ? `cursor-pointer ${lockedClasses}` : 'cursor-pointer')
          }
        >
          🧹 Clear Canvas
        </button>
        {/* FINAL v2.1 — "Save Resume": snapshots the assembled canvas draft +
            template into Vault Resume Storage (shared useSaveResumeToVault
            pipeline — label prompt, max 10, refreshVault badge sync). Locked
            (aria-disabled + guard) while Garud AI processes or a save is in
            flight — spam clicks still register with the click guard. */}
        <button
          type='button'
          onClick={() => {
            if (!allowClick('qc-save')) return
            if (garudLocked || savingResume) return
            onSaveResume()
          }}
          aria-disabled={garudLocked || savingResume ? 'true' : undefined}
          title={
            garudLocked
              ? 'Wait for Garud AI to finish processing'
              : 'Snapshot this resume into Vault Resume Storage (max 10, newest first)'
          }
          className={
            'inline-flex items-center gap-1.5 rounded-full border border-purple-300/50 bg-purple-500/25 px-3 py-1.5 text-[11px] font-bold text-purple-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-purple-500/40 ' +
            (garudLocked || savingResume
              ? `cursor-pointer ${lockedClasses} hover:bg-purple-500/25`
              : 'cursor-pointer')
          }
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
        {/* Purification — SAVE AS: prompts for a NEW filename and POSTs a
            brand-new independent resumeId copy; the active session switches
            to the copy (the original file is never mutated). */}
        <button
          type='button'
          onClick={() => {
            if (!allowClick('qc-save-as')) return
            if (garudLocked || savingResume) return
            onSaveAsResume()
          }}
          aria-disabled={garudLocked || savingResume ? 'true' : undefined}
          title='Save a brand-new independent copy (new filename + new resumeId)'
          className={
            'whitespace-nowrap rounded-full border border-purple-300/35 bg-purple-500/10 px-3 py-1.5 text-[11px] font-bold text-purple-200/90 transition-all duration-200 hover:-translate-y-0.5 hover:bg-purple-500/25 hover:text-purple-100 ' +
            (garudLocked || savingResume
              ? `cursor-pointer ${lockedClasses} hover:bg-purple-500/10`
              : 'cursor-pointer')
          }
        >
          ⧉ Save As
        </button>
        <button
          type='button'
          onClick={() => {
            if (!allowClick('qc-proceed')) return
            if (garudLocked) return
            onProceed()
          }}
          aria-disabled={garudLocked ? 'true' : undefined}
          title={garudLocked ? 'Wait for Garud AI to finish processing' : undefined}
          className={
            'ml-auto whitespace-nowrap rounded-full border border-indigo-300/50 bg-indigo-500/25 px-4 py-1.5 font-[Braah_One] text-[11px] text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/40 ' +
            (garudLocked ? `cursor-pointer ${lockedClasses}` : 'cursor-pointer')
          }
        >
          Proceed to Editor →
        </button>
        </div>
      </div>

      {/* ---- Live A4 canvas — FINAL v2.1: FULL unclipped height. The sheet
             drops the aspect-box lock + internal scroll (the old "cramped
             clipping"); it renders min-h-[1123px] with overflow visible and
             GROWS with multi-page content, scrolling naturally inside the
             right column. sheetWrapRef stays on the wrapper for the workspace's
             overflow measurement (now derived from the sheet's rendered width). ---- */}
      <div ref={sheetWrapRef} className='mx-auto mt-3 w-full max-w-[794px]'>
        <div className='relative w-full rounded-md bg-white shadow-2xl ring-2 ring-transparent'>
          <DataContext.Provider value={previewContext}>
            <Page className='min-h-[1123px]! overflow-visible!' />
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

      {/* ---- Section Order / Reorder pane — FINAL v2.1: sits DIRECTLY below
             the A4 page inside the same scrollable right column ---- */}
      <div className='mt-3 flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/60 p-3'>
        <span className='text-[10px] font-bold uppercase tracking-[0.18em] text-white/45'>
          Section order — reorder / remove
        </span>
        {canvasIsEmpty && !(overlays?.added && Object.keys(overlays.added).length > 0) ? (
          <p className='text-[11px] text-white/35'>
            Nothing placed yet — every tapped bubble appears here for reordering or removal.
          </p>
        ) : (
          QUICK_CRAFT_SECTIONS.filter(
            (section) =>
              (canvas[section.key] || []).length > 0 ||
              (overlays?.added?.[section.key] || []).length > 0
          ).map((section) => {
            const placed = canvas[section.key] || []
            // Purification — editor-added (non-vault) overlay entries ride
            // the tray as dashed remove-only chips after the placed bubbles.
            const added = overlays?.added?.[section.key] || []
            return (
              <div key={section.key} className='flex flex-wrap items-center gap-1.5'>
                <span className='w-40 shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/50'>
                  {section.title}
                </span>
                {placed.map((id, index) => {
                  const bubble = allById[id]
                  // Purification — a manual-edit overlay replaces the chip's
                  // display title (the bubble itself stays active).
                  const override = overlays?.edits?.[section.key]?.[id]
                  const chipTitle = override
                    ? entryDisplayTitle(section.key, override)
                    : bubble?.title || 'Entry'
                  return (
                    <span
                      key={id}
                      className={
                        'inline-flex items-center gap-1 rounded-full border bg-gradient-to-br px-2 py-1 text-[11px] font-semibold text-white ' +
                        SECTION_BUBBLE_STYLES[section.key]
                      }
                      title={override ? 'Manually edited in the builder — edits preserved' : undefined}
                    >
                      <span className='max-w-[16rem] truncate'>{chipTitle}</span>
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
                  {/* Purification — editor-added (non-vault) overlay entries:
                      dashed remove-only chips (no reorder arrows). */}
                  {added.map((entry, index) => (
                    <span
                      key={`added-${section.key}-${index}`}
                      className='inline-flex items-center gap-1 rounded-full border border-dashed border-white/30 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/85'
                      title='Added in the builder (not vault-backed) — edits preserved'
                    >
                      <span className='max-w-[16rem] truncate'>
                        {entryDisplayTitle(section.key, entry)}
                      </span>
                      <button
                        type='button'
                        aria-label='Remove added entry'
                        onClick={() => onRemoveAdded(section.key, index)}
                        className='cursor-pointer px-0.5 text-rose-200/80 transition-colors hover:text-rose-100'
                      >
                        ✕
                      </button>
                    </span>
                  ))}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default QuickCraftCanvas