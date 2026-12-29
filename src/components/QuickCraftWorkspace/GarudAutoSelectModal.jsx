// Subphase 2D/2E-polish/FINAL-v2 — Garud JD auto-pick modal (QuickCraft).
// Two clear choices up front (FINAL v2):
//   • ✍️ Add New JD — paste a fresh JD → POST /api/vault/quickcraft/auto-select
//     (session cookie → authoritative MongoDB master_vault; body vault
//     fallback) → deterministically validated selection applied to the canvas
//     as ONE undoable step. FINAL v2.1: BOTH paths LOCK IN and CLOSE the modal
//     IMMEDIATELY — the in-flight status lives in the left column's top Garud
//     AI bubble (spinner + "Processing JD with Garud AI...") until the canvas
//     populates. On success a compact SweetAlert "Save this JD to Vault JD
//     Storage?" prompt may follow (Yes → POST /api/vault/artifacts/jd;
//     identical text bumps the existing entry). The giant match-summary toast
//     is gone — only the tiny workspace confirmation + guardrail warnings.
//   • 💼 Choose from Saved JDs — a professional custom dropdown listing the
//     user's latest saved JDs (role/company title, date, 2-line excerpt);
//     selecting a JD immediately locks it in, auto-closes the modal and runs
//     Garud Auto-Pick on the vault bubbles (no save prompt — already saved).
// "Skip — Build Manually" closes the modal. initialJD (router state from
// Vault JD Storage's "Build in QuickCraft →") prefills the textarea on mount.
import { useState } from 'react'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { QUICKCRAFT_AUTOSELECT_ENDPOINT, VAULT_ARTIFACT_JD_ENDPOINT } from '../../config'
// SESSION-TOKEN — credentials 'include' + Authorization: Bearer fallback.
import { authFetch } from '../../utils/authToken'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import {
  consumeGarudStopToast,
  notifyGarudFallback,
  sanitizeUpstreamDetail,
  startGarudTrackedRequest,
} from '../../utils/garudRequests'
// Phase 2 (Task 3) — the auto-pick result notes (guardrail warnings incl. the
// blank-section / minimum-backfill notes, fallback flags) ride the floating
// Garud dock's UNREAD notification inbox instead of blocking toast.warn
// popups — users review & accept suggested bubbles cleanly from the drawer.
import { pushGarudWarnings } from '../../utils/garudNotifications'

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

const modeButtonClasses = (active) =>
  'cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-200 ' +
  (active
    ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100'
    : 'border-white/15 bg-white/5 text-white/55 hover:bg-white/10 hover:text-white')

const GarudAutoSelectModal = ({
  open,
  onClose,
  vault,
  currentCanvasIds,
  onApply,
  onProcessingChange,
  savedJDs = [],
  initialJD = '',
}) => {
  const { refreshVault } = useAuth()
  const [jobDescription, setJobDescription] = useState(initialJD)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [jdMode, setJdMode] = useState('new') // 'new' | 'saved'
  const [savedOpen, setSavedOpen] = useState(false)

  if (!open) return null

  const handleClose = () => {
    if (loading) return // never dismiss mid-flight
    setJobDescription('')
    setError('')
    setJdMode('new')
    setSavedOpen(false)
    onClose?.()
  }

  // FINAL v2 — Vault JD Storage save (POST /api/vault/artifacts/jd; the
  // backend dedups identical normalized text by bumping the existing entry).
  const saveJDToVault = async (text) => {
    try {
      const response = await authFetch(VAULT_ARTIFACT_JD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.detail || `JD save failed (HTTP ${response.status})`)
      }
      // FINAL v2.1 — immediate context sync (same stale-badge fix as Resume
      // Storage): Vault JD Storage renders correctly without a reload.
      await refreshVault?.()
      toast.success('JD saved to Vault JD Storage 🦅')
    } catch (fetchError) {
      toast.error(fetchError?.message || 'Could not save this JD to your Vault.')
    }
  }

  // Non-intrusive SweetAlert save prompt for NEW (pasted) JDs — fires after
  // the auto-pick succeeds and the modal has closed; never blocks the flow.
  const promptSaveNewJD = (text) => {
    // FINAL v2.1 — compact dialog: title + Yes/No ONLY (the white explanatory
    // paragraph is gone; shared compact chrome from swalCompact.js).
    Swal.fire({
      title: '<strong>Save this JD to Vault JD Storage?</strong>',
      icon: 'question',
      color: 'white',
      showCancelButton: true,
      width: COMPACT_SWAL_WIDTH,
      customClass: COMPACT_SWAL_CLASS,
      confirmButtonText: '<b>Yes, Save</b>',
      cancelButtonText: '<b>No</b>',
    }).then((result) => {
      if (result?.isConfirmed) saveJDToVault(text)
    })
  }

  // Shared auto-pick runner — `source` is 'new' (pasted JD → save prompt) or
  // 'saved' (a saved JD was selected → already in storage, no prompt).
  const runAutoPick = async (rawText, source) => {
    const jd = String(rawText || '').trim()
    if (!jd) {
      setError('Paste the target job description first.')
      return
    }
    // Phase 6 (Task 5) — CONCURRENT GUARD + global telemetry: while ANY Garud
    // request is in flight the tracked helper fires the yellow "Garud is
    // already working overtime!" warning and returns null — abort before any
    // local state change. Otherwise the request registers in the GLOBAL
    // telemetry store: the unified floating Garud dock owns the ring /
    // elapsed counter / slow-network label / Stop ■ from here on.
    const tracked = startGarudTrackedRequest(
      QUICKCRAFT_AUTOSELECT_ENDPOINT,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ jobDescription: jd, currentCanvasIds, vault }),
      },
      'Processing JD with Garud AI…'
    )
    if (!tracked) return
    setLoading(true)
    setError('')
    // FINAL v2.1 — LOCK IN and CLOSE the modal immediately; the workspace's
    // garudProcessing lock (Save / Proceed / Clear) rides onProcessingChange.
    onProcessingChange?.(true)
    onClose?.()
    setJobDescription('')
    try {
      const response = await tracked.promise
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        // Purification — raw gateway/HTML error strings must NEVER leak into
        // the user-facing toast; only clean backend details pass through.
        throw new Error(
          sanitizeUpstreamDetail(
            data?.detail,
            `Auto-select failed (HTTP ${response.status})`
          )
        )
      }
      // Purification — zero dead-end guarantee: when EVERY upstream AI
      // gateway failed (502/timeout/empty after the backend's full provider
      // cascade), the deterministic local matcher still selected the Vault —
      // Phase 2: the SHARED subtle fallback info toast + the items render
      // normally.
      notifyGarudFallback(data)
      // Hand the validated selection to the canvas (ONE undoable step). The
      // workspace's tiny "Garud auto-picked matching vault items" confirmation
      // is the only success toast. Phase 2 (Task 3) — the guardrail / minimum
      // -backfill warnings (e.g. "Since the model returned blank for
      // experiences…") ride the floating-Garud drawer's UNREAD inbox instead
      // of blocking toast.warn popups — review & accept the suggested bubbles
      // cleanly from there.
      onApply?.(data?.selectedIds || {})
      pushGarudWarnings(data?.warnings, 'Garud auto-pick notes')
      if (source === 'new') promptSaveNewJD(jd)
    } catch (fetchError) {
      // The modal is already closed — the outcome rides the workspace toasts.
      if (fetchError?.isJdCancelled) {
        // Phase 6 (Task 5) — a floating-dock Stop already toasted
        // "Garud analysis stopped"; only a non-Stop cancel gets its own toast.
        if (!consumeGarudStopToast()) toast.info('Garud auto-select cancelled')
      } else {
        toast.error(fetchError?.message || 'Garud auto-select failed')
      }
      console.error('[QuickCraft] Garud auto-select failed:', fetchError)
    } finally {
      onProcessingChange?.(false)
      setLoading(false)
    }
  }

  const savedList = Array.isArray(savedJDs) ? savedJDs : []

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center p-4'
      role='dialog'
      aria-modal='true'
      aria-label='Garud JD auto-pick'
    >
      <div
        className='animate-backdrop-fade absolute inset-0 bg-black/70 backdrop-blur-sm'
        onClick={handleClose}
      />
      <div className='animate-scale-in relative w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-7'>
        <button
          type='button'
          onClick={handleClose}
          disabled={loading}
          aria-label='Close Garud auto-pick'
          className='absolute right-4 top-4 cursor-pointer rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/60 transition-all duration-200 hover:bg-white/10 hover:text-white disabled:opacity-40'
        >
          ✕
        </button>

        <h2 className='font-[Poppins] text-xl font-bold text-white'>✨ Auto-Pick with Garud AI</h2>
        <p className='mt-1 text-sm leading-relaxed text-white/55'>
          Two ways in — paste a fresh JD, or lock in one of your saved Vault
          JDs. Garud selects the best-matching entries from your Master Vault
          ONLY (vault-only ids, strict section caps, minimum-1 backfills).
          Applied to the canvas as one undoable step.
        </p>

        {/* FINAL v2 — Saved vs New JD choice */}
        <div className='mt-4 flex flex-wrap gap-2' role='group' aria-label='JD source'>
          <button
            type='button'
            aria-pressed={jdMode === 'new'}
            disabled={loading}
            onClick={() => setJdMode('new')}
            className={modeButtonClasses(jdMode === 'new')}
          >
            ✍️ Add New JD
          </button>
          <button
            type='button'
            aria-pressed={jdMode === 'saved'}
            disabled={loading}
            onClick={() => setJdMode('saved')}
            className={modeButtonClasses(jdMode === 'saved')}
          >
            💼 Choose from Saved JDs{savedList.length > 0 ? ` (${savedList.length})` : ''}
          </button>
        </div>

        {jdMode === 'new' ? (
          <>
            <textarea
              rows={6}
              value={jobDescription}
              onChange={(event) => setJobDescription(event.target.value)}
              disabled={loading}
              placeholder='Paste the job description…'
              className='mt-4 w-full resize-y rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 transition-colors focus:border-emerald-300/60 focus:outline-none'
            />

            {error && <p className='mt-2 text-xs font-semibold text-rose-300'>⚠️ {error}</p>}

            <div className='mt-5 flex flex-wrap items-center justify-end gap-2'>
              <button
                type='button'
                onClick={handleClose}
                disabled={loading}
                className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white/70 transition-all hover:bg-white/10 hover:text-white disabled:opacity-40'
              >
                Skip — Build Manually
              </button>
              <button
                type='button'
                onClick={() => runAutoPick(jobDescription, 'new')}
                disabled={loading}
                className='cursor-pointer rounded-full border border-emerald-400/50 bg-emerald-500/25 px-5 py-2 text-xs font-bold text-emerald-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/40 disabled:pointer-events-none disabled:opacity-50'
              >
                {loading ? (
                  <span className='inline-flex items-center gap-2'>
                    <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-200/40 border-t-emerald-200' />
                    Garud is analyzing the JD…
                  </span>
                ) : (
                  '✨ Auto-Pick My Best Entries'
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Saved-JD dropdown — selecting an option locks it in IMMEDIATELY
                (auto-pick runs, the modal auto-closes, no save prompt). */}
            <div className='relative mt-4'>
              <button
                type='button'
                disabled={loading || savedList.length === 0}
                onClick={() => setSavedOpen((prev) => !prev)}
                aria-expanded={savedOpen}
                className='flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50'
              >
                <span className='truncate text-white/70'>💼 Select a saved JD…</span>
                <span aria-hidden='true' className='text-white/50'>{savedOpen ? '▴' : '▾'}</span>
              </button>
              {savedOpen && (
                <div className='animate-scale-in absolute left-0 right-0 top-full z-10 mt-2 max-h-64 overflow-y-auto no-scrollbar rounded-2xl border border-white/10 bg-slate-900/95 p-2 shadow-2xl shadow-black/60'>
                  {savedList.map((jd) => (
                    <button
                      key={jd.id}
                      type='button'
                      disabled={loading}
                      onClick={() => {
                        setSavedOpen(false)
                        runAutoPick(String(jd?.text || ''), 'saved')
                      }}
                      className='flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10 disabled:opacity-50'
                    >
                      <span className='flex items-center justify-between gap-2'>
                        <span className='truncate text-xs font-bold text-white'>
                          {jd.title || 'Untitled JD'}
                          {jd.company ? (
                            <span className='font-semibold text-emerald-200'> · {jd.company}</span>
                          ) : null}
                        </span>
                        <span className='shrink-0 text-[10px] text-white/40'>
                          {formatWhen(jd.updatedAt)}
                        </span>
                      </span>
                      <span className='line-clamp-2 text-[11px] leading-snug text-white/50'>
                        {twoLineExcerpt(jd.text)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && <p className='mt-2 text-xs font-semibold text-rose-300'>⚠️ {error}</p>}

            {savedList.length === 0 && (
              <p className='mt-3 text-xs leading-relaxed text-white/45'>
                No saved JDs yet — save one from Karman-o-Meter (the prompt
                appears after a new-JD analysis), or switch to{' '}
                <button
                  type='button'
                  onClick={() => setJdMode('new')}
                  className='cursor-pointer text-emerald-200 underline'
                >
                  Add New JD
                </button>
                .
              </p>
            )}

            <div className='mt-5 flex flex-wrap items-center justify-end gap-2'>
              <button
                type='button'
                onClick={handleClose}
                disabled={loading}
                className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white/70 transition-all hover:bg-white/10 hover:text-white disabled:opacity-40'
              >
                Skip — Build Manually
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default GarudAutoSelectModal