// Subphase 2D/2E-polish — QuickCraft left column (w-1/3): every saved Master
// Vault item as a crisp summary bubble with a crisp TAP-TO-DROP interaction
// (Subphase 2E replaced the HTML5 drag-and-drop mechanics — one click/tap on
// an available bubble appends it to the A4 canvas, a second click on a placed
// bubble removes it; Enter/Space work identically), 8 distinct section colors,
// live per-section counters ("2 / 3"), a "+ Tap to add" hover badge on unplaced
// bubbles and a "✓ Added" badge + click-to-remove toggle on placed ones, plus
// the template-aware single Photo / College Logo slot (disabled with a tooltip
// on the center-aligned classic template). The Mandatory Personal Details gate
// is enforced by the workspace's add handler (toast) — the palette additionally
// shows a lock hint until Personal Details is placed.
import { QUICK_CRAFT_SECTIONS, SECTION_BUBBLE_STYLES, templateAllowsImage } from './canvasModel'
import { allowClick } from '../../utils/clickGuard'

const QuickCraftPalette = ({
  bubblesBySection,
  canvas,
  template,
  highlightMissing,
  garudProcessing,
  garudWait,
  onGarud,
  onKeepWaiting,
  onCancelGarud,
  onToggleBubble,
  onImageFile,
  onRemoveImage,
  imageInputRef,
}) => {
  const gateOpen = (canvas.personalDetails || []).length > 0
  // Purification (Task 3) — adaptive wait state: live elapsed-seconds counter
  // while Garud processes; after 20s the card flips to the "Slow network
  // detected" status and reveals Keep Waiting / Cancel so slow-connection
  // users can let a long JD finish cleanly instead of failing prematurely.
  const slowNetwork = Boolean(garudWait?.slow) && !garudWait?.keepWaiting

  return (
    <div className='flex h-full flex-col gap-3 overflow-y-auto no-scrollbar scroll-smooth pr-1'>
      {/* FINAL v2.1 — top Garud AI bubble: opens the JD auto-pick modal; while
          a JD is in flight it BECOMES the live processing card (spinner +
          live elapsed timer; "Slow network detected — retrying with Garud
          (Ns)..." past 20s with Keep Waiting / Cancel controls) and re-clicks
          are locked until the selected bubbles populate the canvas. */}
      {garudProcessing ? (
        <div
          role='status'
          aria-live='polite'
          className='flex w-full cursor-not-allowed flex-col gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2.5 opacity-90'
        >
          <div className='flex items-center gap-2.5'>
            <span className='h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-emerald-200/40 border-t-emerald-200' />
            <span className='flex min-w-0 flex-col'>
              <span className='text-xs font-bold text-emerald-100'>
                {slowNetwork
                  ? `Slow network detected — retrying with Garud (${garudWait.elapsed}s)...`
                  : `Processing JD with Garud AI... (${garudWait?.elapsed ?? 0}s)`}
              </span>
              <span className='text-[10px] leading-snug text-emerald-200/60'>
                {slowNetwork
                  ? 'High-latency network — Garud is still working on your JD.'
                  : 'Selecting your best-matching vault entries…'}
              </span>
            </span>
          </div>
          {slowNetwork && (
            <div className='flex flex-wrap items-center gap-1.5'>
              <button
                type='button'
                onClick={onKeepWaiting}
                className='cursor-pointer rounded-full border border-emerald-300/50 bg-emerald-500/25 px-2.5 py-1 text-[10px] font-bold text-emerald-100 transition-all hover:bg-emerald-500/40'
              >
                ⏳ Keep Waiting
              </button>
              <button
                type='button'
                onClick={onCancelGarud}
                className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
              >
                ✕ Cancel
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Guardrail: the idle bubble is a real button — re-clicks open the modal. */
        <button
          type='button'
          onClick={() => {
            if (!allowClick('qc-garud')) return
            onGarud()
          }}
          aria-label='Auto-pick vault entries with Garud AI'
          className='flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/20 via-slate-800/40 to-teal-500/15 px-3 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300/60 hover:bg-emerald-500/25'
        >
          <span className='shrink-0 text-lg' aria-hidden='true'>
            ✨
          </span>
          <span className='flex flex-col'>
            <span className='text-xs font-bold text-emerald-100'>
              Garud AI — JD Auto-Pick
            </span>
            <span className='text-[10px] leading-snug text-emerald-200/60'>
              Paste a JD (or pick a saved one) — Garud fills your canvas
            </span>
          </span>
          <span className='ml-auto shrink-0 text-emerald-200/70' aria-hidden='true'>
            ▸
          </span>
        </button>
      )}

      {!gateOpen && (
        <div className='rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-100'>
          🔒 Tap <b>Personal Details</b> first to initialize your resume header
        </div>
      )}

      {QUICK_CRAFT_SECTIONS.map((section) => {
        const bubbles = bubblesBySection[section.key] || []
        const placed = canvas[section.key] || []
        const belowMin = placed.length < section.min
        const atCap = placed.length >= section.max
        const isFull = atCap && !belowMin
        return (
          <section
            key={section.key}
            className={
              'rounded-2xl border p-2.5 transition-all duration-200 ' +
              (highlightMissing && belowMin
                ? 'border-rose-400/60 bg-rose-500/10 ring-1 ring-rose-400/40'
                : 'border-white/10 bg-white/5')
            }
          >
            <header className='mb-1.5 flex items-center justify-between gap-2 px-1'>
              <h3 className='text-[10px] font-bold uppercase tracking-[0.14em] text-white/70'>
                {section.title}
              </h3>
              <span
                className={
                  'rounded-full border px-2 py-0.5 text-[10px] font-bold ' +
                  (belowMin
                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                    : atCap
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/15 bg-white/5 text-white/60')
                }
              >
                {placed.length} / {section.max}
              </span>
            </header>

            {bubbles.length === 0 ? (
              <p className='px-1 pb-1 text-[11px] text-white/35'>
                No saved entries — add them in the Master Vault.
              </p>
            ) : (
              <div className='flex flex-col gap-1.5'>
                {bubbles.map((bubble) => {
                  const isPlaced = placed.includes(bubble.id)
                  const canAdd = !isPlaced && !isFull && (section.key === 'personalDetails' || gateOpen)
                  return (
                    <div
                      key={bubble.id}
                      role='button'
                      tabIndex={isFull ? -1 : 0}
                      aria-disabled={isFull}
                      aria-label={
                        isPlaced
                          ? `${section.title}: ${bubble.title} (added — click to remove from the canvas)`
                          : `${section.title}: ${bubble.title}${canAdd ? ' (tap to add)' : ''}`
                      }
                      title={isPlaced ? 'Click to remove from the canvas' : undefined}
                      onClick={() => onToggleBubble(bubble)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onToggleBubble(bubble)
                        }
                      }}
                      className={
                        'group flex items-center justify-between gap-2 rounded-xl border bg-gradient-to-br px-3 py-2 transition-all duration-200 ' +
                        SECTION_BUBBLE_STYLES[section.key] +
                        ' ' +
                        (isPlaced
                          ? 'cursor-pointer opacity-75 hover:-translate-y-0.5 hover:opacity-100 hover:shadow-lg hover:ring-1 hover:ring-rose-400/50'
                          : isFull
                            ? 'cursor-not-allowed opacity-60'
                            : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]')
                      }
                    >
                      <span className='min-w-0'>
                        <span className='block truncate text-xs font-bold text-white'>{bubble.title}</span>
                        {bubble.subtitle && (
                          <span className='block truncate text-[10px] text-white/50'>{bubble.subtitle}</span>
                        )}
                      </span>
                      {isPlaced ? (
                        <span className='shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200'>
                          ✓ Added
                        </span>
                      ) : isFull ? (
                        <span className='shrink-0 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200'>
                          cap {section.max}
                        </span>
                      ) : canAdd ? (
                        <span className='pointer-events-none shrink-0 rounded-full border border-white/25 bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-white/85 opacity-0 transition-opacity duration-150 group-hover:opacity-100'>
                          + Tap to add
                        </span>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}

      {/* 8th slot — the single template-aware photo / college logo */}
      <section className='rounded-2xl border border-white/10 bg-white/5 p-2.5'>
        <header className='mb-1.5 flex items-center justify-between gap-2 px-1'>
          <h3 className='text-[10px] font-bold uppercase tracking-[0.14em] text-white/70'>
            Photo / College Logo
          </h3>
          <span className='rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/60'>
            {canvas.image ? '1 / 1' : '0 / 1'}
          </span>
        </header>
        <input
          ref={imageInputRef}
          type='file'
          accept='image/*'
          onChange={onImageFile}
          className='hidden'
        />
        {templateAllowsImage(template) ? (
          canvas.image ? (
            <div className='flex items-center gap-2 rounded-xl border border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-500/25 to-pink-500/10 px-3 py-2'>
              <img src={canvas.image} alt='Selected photo or college logo' className='h-9 w-9 rounded-md object-cover' />
              <span className='min-w-0 flex-1 text-xs font-bold text-white'>Header image placed</span>
              <button
                type='button'
                onClick={onRemoveImage}
                className='shrink-0 cursor-pointer rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
              >
                ✕ Remove
              </button>
            </div>
          ) : (
            <div
              role='button'
              tabIndex={0}
              aria-label='Upload photo or college logo (max 1)'
              onClick={() => imageInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  imageInputRef.current?.click()
                }
              }}
              className='cursor-pointer rounded-xl border border-dashed border-fuchsia-400/40 bg-fuchsia-500/10 px-3 py-3 text-center text-[11px] font-semibold text-fuchsia-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-fuchsia-500/20'
            >
              📷 Upload photo / college logo (max 1 — shown top-right on left-aligned templates)
            </div>
          )
        ) : (
          <div
            title='Image slot unavailable on center-aligned template'
            className='cursor-not-allowed rounded-xl border border-dashed border-white/15 bg-white/5 px-3 py-3 text-center text-[11px] font-semibold text-white/35'
          >
            🚫 Image slot unavailable on center-aligned template
          </div>
        )}
      </section>
    </div>
  )
}

export default QuickCraftPalette