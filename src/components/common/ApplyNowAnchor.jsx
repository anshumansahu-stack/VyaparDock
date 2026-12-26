// Phase 5 (Task 2) — Apply Now anchor + the post-click tracking toast.
//
// Apply Now opens the provider's applyUrl in a new tab (the literal
// target="_blank" rel="noopener noreferrer" contract) and fires a
// NON-INTRUSIVE confirmation toast:
//   "Did you complete your application for [Role] at [Company]?"  [Mark Applied]
// Confirming auto-saves the listing into Vault Saved Jobs with status
// "Applied" + appliedAt (markJobApplied → POST /api/vault/jobs — the jobId
// dedupe refreshes an already-saved job without downgrading its tracked
// status; the marking itself is idempotent). The toastId is per-job, so
// repeated clicks never spam the toast stack. Shared by the Sandhaan job
// card, the detail drawer and the /vault Saved Jobs tab.
import { toast } from 'react-toastify'
import { markJobApplied, updateJobStatus } from '../Sandhaan/sandhaanApi'

// Module-private on purpose — the react-refresh only-export-components rule
// keeps this file component-only; every consumer renders <ApplyNowAnchor>.
// Phase 5 final polish — the OPTIONAL resumeId/resumeTitle carry the active
// saved resume's identity: after the auto-save (markJobApplied → POST
// /api/vault/jobs with status "Applied"), a follow-up PATCH
// /api/vault/jobs/{jobId}/status attaches appliedResumeId +
// appliedResumeTitle so the Saved Jobs tab records exactly which resume
// version was submitted (omitted → the stored provenance survives).
const showApplyConfirmToast = (job, resumeId = '', resumeTitle = '') => {
  const role = String(job?.title || '').trim() || 'this role'
  const company = String(job?.company || '').trim()
  const place = company ? ` at ${company}` : ''
  const toastKey = `apply-confirm-${job?.jobId || job?.id || `${role}-${company}`}`
  toast(
    ({ toastId }) => (
      <div className='flex flex-col gap-2 text-left'>
        <p className='text-sm font-semibold text-white'>
          Did you complete your application for {role}
          {place}?
        </p>
        <button
          type='button'
          onClick={async () => {
            toast.dismiss(toastId)
            try {
              await markJobApplied(job)
              // Provenance follow-up — only when a resume identity was
              // supplied AND the job carries a stable id to PATCH.
              if (resumeId || resumeTitle) {
                const jobId = String(job?.jobId || job?.id || '').trim()
                if (jobId) {
                  await updateJobStatus(jobId, 'Applied', {
                    appliedResumeId: resumeId,
                    appliedResumeTitle: resumeTitle,
                  })
                }
              }
              toast.success(`Marked "${role}" as Applied ✓ — tracked in Saved Jobs`)
            } catch (error) {
              toast.error(error?.message || 'Could not mark this job as applied.')
            }
          }}
          className='self-start rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/35'
        >
          ✓ Mark Applied
        </button>
      </div>
    ),
    { toastId: toastKey, autoClose: 12000, closeButton: false }
  )
}

// The Apply Now anchor — renders nothing when the provider exposes no
// applyUrl (the callers keep their own "no apply link" fallbacks).
export const ApplyNowAnchor = ({ job, className = '', children = 'Apply Now ↗', resumeId = '', resumeTitle = '' }) => {
  const applyUrl = String(job?.applyUrl || '').trim()
  if (!applyUrl) return null
  return (
    <a
      href={applyUrl}
      target='_blank'
      rel='noopener noreferrer'
      onClick={() => showApplyConfirmToast(job, resumeId, resumeTitle)}
      className={className}
    >
      {children}
    </a>
  )
}

export default ApplyNowAnchor