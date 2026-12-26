// Phase 2 — the UNIFIED floating Garud button + notification drawer.
//
// The SAME 🦅 orb + glassmorphic drawer contract as /edit_resume's builder
// Garud (AICopilotBar), extracted into a reusable dock for the other Garud
// trigger surfaces:
//   • /quick_craft — with the JD Auto-Pick trigger (the Enter-JD modal itself
//     stays intact; the dock only opens it) + the in-flight progress ring;
//   • /vault — notifications-only (the shared refine/ingest triggers push
//     their contract warnings here instead of blocking yellow toasts).
//
// In-flight feedback (Task 2/3): while `processing`, a spinning progress ring
// wraps the FAB (teal, amber-past-20s) and a status pill beside it carries the
// LIVE elapsed-seconds counter + the progressive "Slow network detected —
// retrying with Garud (Ns)..." buffering state with Keep Waiting / Cancel
// controls (shared contract from utils/garudRequests.js).
//
// Drawer inbox: unread items from the shared garudNotifications store light
// the FAB's pulsing badge; opening the drawer marks them read (items stay
// listed until dismissed). `children` injects page-specific sections.
import { useState } from 'react'
import {
  clearGarudNotifications,
  dismissGarudNotification,
  markGarudNotificationsRead,
  useGarudNotifications,
} from '../../utils/garudNotifications'
import { allowClick } from '../../utils/clickGuard'
// Phase 6 (Task 5) — the dock is now FULLY telemetry-driven: the global
// Garud request store (utils/garudRequests.js) feeds the spinning progress
// ring, the live elapsed-seconds counter, the slow-network retry label and
// the new Stop (■) abort control. Every Garud trigger on /quick_craft +
// /vault registers itself there, so this ONE floating button is the single
// in-flight status surface — identical contract to /edit_resume's orb.
import {
  keepWaitingGarudRequest,
  stopActiveGarudRequest,
  useGarudTelemetry,
} from '../../utils/garudRequests'

const TONE_STYLES = {
  warn: 'border-amber-400/40 bg-amber-500/10 text-amber-100',
  info: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-100',
  success: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100',
}

const FloatingGarudDock = ({
  onAutoPick = null,
  autoPickLabel = '✨ Garud AI — JD Auto-Pick',
  autoPickHint = '',
  children = null,
}) => {
  const [open, setOpen] = useState(false)
  const { items, unreadCount } = useGarudNotifications()
  // Phase 6 (Task 5) — global in-flight telemetry (null = idle).
  const wait = useGarudTelemetry()
  const processing = wait !== null
  const slow = Boolean(wait?.slow) && !wait?.keepWaiting

  // Opening the drawer marks the inbox read (the FAB badge silences; items
  // stay listed until explicitly dismissed — the review-surface contract).
  const toggleOpen = () => {
    if (!open) markGarudNotificationsRead()
    setOpen(!open)
  }

  const handleAutoPick = () => {
    if (!allowClick('garud-dock-autopick')) return
    setOpen(false)
    onAutoPick?.()
  }

  return (
    <>
      {/* ---- Floating Garud trigger orb (bottom-right, never in flow) ---- */}
      <button
        type='button'
        onClick={toggleOpen}
        aria-label='Garud — The VyaparBot'
        aria-expanded={open}
        title='Garud — The VyaparBot'
        className='no-print group fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 text-2xl shadow-2xl shadow-black/40 transition-all duration-200 ease-out hover:scale-105 active:scale-95 print:hidden'
      >
        {/* In-flight progress ring — spins around the orb while Garud AI
            processes (teal; amber once the slow-network state kicks in). */}
        {processing && (
          <span
            aria-hidden='true'
            className={
              'pointer-events-none absolute -inset-1.5 rounded-full border-2 border-t-transparent animate-spin ' +
              (slow ? 'border-amber-300/80' : 'border-teal-300/70')
            }
          />
        )}
        <span aria-hidden='true'>🦅</span>
        {/* Phase 6 (Task 5) — Stop (■) abort badge: visible ON the orb while
            any Garud request is in flight; one click aborts the active
            AbortController instantly (the tracked promise rejects, the busy
            states reset and the store toasts "Garud analysis stopped"). */}
        {processing && (
          <span
            role='button'
            tabIndex={-1}
            aria-label='Stop Garud analysis'
            title='Stop Garud analysis'
            onClick={(event) => {
              event.stopPropagation()
              stopActiveGarudRequest()
            }}
            className='absolute -left-1 -top-1 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-rose-300/60 bg-rose-600 text-[9px] font-black text-white shadow-lg transition-transform hover:scale-110'
          >
            ■
          </span>
        )}
        {/* Pulsing notification dot — lit while UNREAD Garud notes exist. */}
        {unreadCount > 0 && (
          <span className='pointer-events-none absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5' aria-hidden='true'>
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75' />
            <span className='relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-slate-950 bg-amber-400' />
          </span>
        )}
        {/* Hover tooltip */}
        <span
          role='tooltip'
          className='pointer-events-none absolute right-[4.25rem] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-100 opacity-0 shadow-xl backdrop-blur-md transition-opacity duration-200 ease-out group-hover:opacity-100'
        >
          Garud — The VyaparBot
        </span>
      </button>

      {/* ---- In-flight status pill (live elapsed timer + slow-buffer state) ---- */}
      {processing && (
        <div
          role='status'
          aria-live='polite'
          className={
            'no-print fixed bottom-8 right-24 z-50 flex max-w-[62vw] flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 shadow-2xl shadow-black/50 backdrop-blur-md print:hidden sm:max-w-xs ' +
            (slow ? 'border-amber-400/50 bg-slate-900/95' : 'border-teal-400/40 bg-slate-900/95')
          }
        >
          <span className='flex items-center gap-2'>
            <span
              className={
                'h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 ' +
                (slow ? 'border-amber-200/40 border-t-amber-200' : 'border-teal-200/40 border-t-teal-200')
              }
            />
            <span className={'text-[11px] font-bold md:text-xs ' + (slow ? 'text-amber-100' : 'text-teal-100')}>
              {slow
                ? `Slow network detected — retrying with Garud (${wait.elapsed}s)...`
                : `Garud is working… (${wait?.elapsed ?? 0}s)`}
            </span>
          </span>
          {slow && (
            <span className='flex flex-wrap items-center gap-1.5'>
              <button
                type='button'
                onClick={keepWaitingGarudRequest}
                className='cursor-pointer rounded-full border border-amber-300/50 bg-amber-500/25 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition-all hover:bg-amber-500/40'
              >
                ⏳ Keep Waiting
              </button>
              {/* Phase 6 (Task 5) — the Stop (■) abort control on the status
                  pill (the same orb badge aborts the active request). */}
              <button
                type='button'
                onClick={stopActiveGarudRequest}
                className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
              >
                ■ Stop
              </button>
            </span>
          )}
        </div>
      )}

      {/* ---- Floating Garud drawer ---- */}
      {open && (
        <div className='no-print animate-scale-in fixed bottom-24 right-6 z-50 flex max-h-[70vh] w-[92vw] max-w-md flex-col gap-3 overflow-y-auto no-scrollbar rounded-2xl border border-indigo-400/30 bg-slate-900/85 p-4 shadow-2xl shadow-black/50 backdrop-blur-md print:hidden'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='animate-ai-glow inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-200'>
              🦅 Garud — The VyaparBot
            </span>
            <button
              type='button'
              onClick={() => setOpen(false)}
              aria-label='Minimize Garud drawer'
              className='ml-auto cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/60 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white'
            >
              ✕
            </button>
          </div>

          {/* ---- JD Auto-Pick trigger (QuickCraft only) ---- */}
          {onAutoPick && (
            <button
              type='button'
              onClick={handleAutoPick}
              disabled={processing}
              className='w-full cursor-pointer rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/30 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50'
            >
              {processing ? (
                <span className='inline-flex items-center gap-2'>
                  <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-200/40 border-t-emerald-200' />
                  Garud is processing…
                </span>
              ) : (
                autoPickLabel
              )}
            </button>
          )}
          {onAutoPick && autoPickHint && (
            <p className='-mt-1 text-[10px] leading-snug text-white/40'>{autoPickHint}</p>
          )}

          {/* ---- Notification inbox (shared garudNotifications store) ---- */}
          <div className='rounded-xl border border-white/10 bg-white/5 p-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <span className='text-[11px] font-bold uppercase tracking-widest text-white/50'>
                {`🔔 Garud Notes${unreadCount > 0 ? ` — ${unreadCount} new` : items.length > 0 ? ` — ${items.length}` : ''}`}
              </span>
              {items.length > 0 && (
                <button
                  type='button'
                  onClick={clearGarudNotifications}
                  className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold text-white/60 transition-all hover:bg-white/10 hover:text-white'
                >
                  ✕ Clear All
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <p className='mt-2 text-[11px] leading-snug text-white/40'>
                No Garud notes yet — AI review notes, guardrail warnings and
                auto-pick results land here for clean review.
              </p>
            ) : (
              <div className='mt-2 flex max-h-64 flex-col gap-1.5 overflow-y-auto no-scrollbar'>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={
                      'flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 ' +
                      (TONE_STYLES[item.tone] || TONE_STYLES.warn)
                    }
                  >
                    <span className='min-w-0 flex-1'>
                      <span className='block text-[11px] font-bold'>{item.title}</span>
                      {item.body && (
                        <span className='mt-0.5 block whitespace-pre-line text-[10px] leading-snug opacity-80'>
                          {item.body}
                        </span>
                      )}
                    </span>
                    <button
                      type='button'
                      onClick={() => dismissGarudNotification(item.id)}
                      aria-label={`Dismiss note: ${item.title}`}
                      className='shrink-0 cursor-pointer rounded-full border border-white/20 px-1.5 text-[10px] font-bold opacity-70 transition-all hover:opacity-100'
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {children}
        </div>
      )}
    </>
  )
}

export default FloatingGarudDock