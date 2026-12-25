// Phase 2 — shared live-wait indicator for EVERY Garud AI trigger.
//
// Renders the adaptive-wait state reported every second by
// startJdProcessingRequest's onWait ticker ({ elapsed, slow, keepWaiting }):
//   • idle-fast  → spinner + "<label> (Ns)..." live elapsed-seconds counter;
//   • slow (>= JD_SLOW_NETWORK_AFTER_MS) → the amber progressive buffering
//     indicator "Slow network detected — retrying with Garud (Ns)..." plus
//     Keep Waiting / Cancel controls (Keep Waiting dismisses the warning AND
//     the 150s safety backstop; Cancel aborts user-side).
// Returns null when `wait` is null/undefined (request not in flight), so
// consumers can mount it unconditionally. Shared by Enhance CV
// (/karman_o_meter), Enhance One-Liner (OneLineDescriptionBox in
// /edit_resume + /vault), the Vault enhance buttons, the project-ingest
// panel and the QuickCraft floating Garud dock — one visual contract everywhere.
const GarudWaitIndicator = ({
  wait,
  onKeepWaiting,
  onCancel,
  label = 'Processing with Garud AI...',
  className = '',
}) => {
  if (!wait) return null
  const slow = Boolean(wait.slow) && !wait.keepWaiting
  return (
    <div
      role='status'
      aria-live='polite'
      className={
        'flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2 text-left ' +
        (slow
          ? 'border-amber-400/50 bg-amber-500/10'
          : 'border-teal-400/40 bg-teal-500/10') +
        (' ' + className)
      }
    >
      <span className='flex items-center gap-2'>
        <span
          className={
            'h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 ' +
            (slow ? 'border-amber-200/40 border-t-amber-200' : 'border-teal-200/40 border-t-teal-200')
          }
        />
        <span
          className={
            'text-[11px] font-bold md:text-xs ' +
            (slow ? 'text-amber-100' : 'text-teal-100')
          }
        >
          {slow
            ? `Slow network detected — retrying with Garud (${wait.elapsed}s)...`
            : `${label} (${wait.elapsed}s)`}
        </span>
      </span>
      {slow && (
        <>
          <span className='text-[10px] leading-snug text-amber-200/70'>
            High-latency network — Garud is still working (progressive 20s → 35s → 45s retries).
            Keep waiting or cancel safely.
          </span>
          <span className='flex flex-wrap items-center gap-1.5'>
            {onKeepWaiting && (
              <button
                type='button'
                onClick={onKeepWaiting}
                className='cursor-pointer rounded-full border border-amber-300/50 bg-amber-500/25 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition-all hover:bg-amber-500/40'
              >
                ⏳ Keep Waiting
              </button>
            )}
            {onCancel && (
              <button
                type='button'
                onClick={onCancel}
                className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
              >
                ✕ Cancel
              </button>
            )}
          </span>
        </>
      )}
    </div>
  )
}

export default GarudWaitIndicator