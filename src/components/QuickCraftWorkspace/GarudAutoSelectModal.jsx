// Subphase 2D/2E-polish — Garud JD auto-pick modal (QuickCraft). Paste the
// target JD → POST /api/vault/quickcraft/auto-select (session cookie → the
// server reads the authoritative MongoDB master_vault; the body vault is the
// fallback) → the backend DETERMINISTICALLY validates the selection (vault-only
// ids, caps accounting for currentCanvasIds, min-1 backfills) → the bubbles are
// appended to the canvas as ONE undoable step. Subphase 2E: once the JD is
// locked in and the selection succeeds, the modal CLOSES IMMEDIATELY and
// Garud's match summary + guardrail warnings ride NON-BLOCKING toasts.
// "Skip — Build Manually" closes the modal.
import { useState } from 'react'
import { toast } from 'react-toastify'
import { QUICKCRAFT_AUTOSELECT_ENDPOINT } from '../../config'

const GarudAutoSelectModal = ({ open, onClose, vault, currentCanvasIds, onApply }) => {
  const [jobDescription, setJobDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const handleClose = () => {
    if (loading) return // never dismiss mid-flight
    setJobDescription('')
    setError('')
    onClose?.()
  }

  const handleSubmit = async () => {
    const jd = jobDescription.trim()
    if (!jd) {
      setError('Paste the target job description first.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await fetch(QUICKCRAFT_AUTOSELECT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ jobDescription: jd, currentCanvasIds, vault }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Auto-select failed (HTTP ${response.status})`)
      }
      // Locked in — hand the validated selection to the canvas (ONE undoable
      // step), surface Garud's match summary + guardrail warnings as
      // non-blocking toasts, then CLOSE the modal immediately.
      onApply?.(data?.selectedIds || {})
      const summary =
        typeof data?.matchSummary === 'string' && data.matchSummary.trim()
          ? data.matchSummary.trim()
          : 'Garud locked in your best-matching Master Vault entries.'
      toast.success(`🦅 ${summary}`)
      const warnings = Array.isArray(data?.warnings)
        ? data.warnings.filter((warning) => typeof warning === 'string')
        : []
      warnings.forEach((warning) => toast.warn(`⚠️ ${warning}`))
      setJobDescription('')
      onClose?.()
    } catch (fetchError) {
      setError(fetchError?.message || 'Garud auto-select failed')
      toast.error(fetchError?.message || 'Garud auto-select failed')
      console.error('[QuickCraft] Garud auto-select failed:', fetchError)
    } finally {
      setLoading(false)
    }
  }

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
          Paste the target JD — Garud selects the best-matching entries from your
          Master Vault ONLY (vault-only ids, strict section caps, minimum-1
          backfills). Applied to the canvas as one undoable step.
        </p>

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
            onClick={handleSubmit}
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
      </div>
    </div>
  )
}

export default GarudAutoSelectModal