// Phase 5 (Task 3) — Tab 5: Saved Jobs. Sandhaan's job saves (Save Job /
// Save Both / the Apply Now tracking flow) land here via POST /api/vault/jobs
// (Phase 5 contract: jobId · matchScore · matched/missingSkills · status ·
// savedAt · appliedAt; per-user maxStorageLimit cap; jobId/applyUrl/text
// dedupe). Each card carries:
//   • the shared StorageCapacityBar context + match-score badge,
//   • an INTERACTIVE 4-stage status selector pill
//     (Saved → Applied → Interviewing → Rejected / Closed — PATCH
//     /api/vault/jobs/{jobId}/status; the backend stamps appliedAt on the
//     first Applied marking and later stages preserve it),
//   • a direct Apply Now button (the shared ApplyNowAnchor — the same
//     post-click "Did you complete your application…?" tracking toast),
//   • 🎯 Audit in Karman-o-Meter / ⚡ Tailor in QuickCraft shortcuts (the
//     composed JD text rides the established { jd } router state),
//   • 🗑 single-item delete (confirmed upstream: "Delete Job?") and the
//     orange 🧹 Clear Storage bulk button (strict Swal gate).
import { useNavigate } from 'react-router'
import StorageCapacityBar from '../common/StorageCapacityBar'
import { ApplyNowAnchor } from '../common/ApplyNowAnchor'

const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

// The four application stages (the backend's JOB_STATUSES contract) + the
// per-stage pill tones.
const STATUS_STAGES = [
  { value: 'Saved', active: 'border-white/25 bg-white/10 text-white/80' },
  { value: 'Applied', active: 'border-indigo-300/50 bg-indigo-500/25 text-indigo-100' },
  { value: 'Interviewing', active: 'border-amber-400/50 bg-amber-500/20 text-amber-100' },
  { value: 'Rejected / Closed', active: 'border-rose-400/50 bg-rose-500/20 text-rose-200' },
]

const INACTIVE_STAGE =
  'border-white/10 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/75'

// Color-coded match badge (mirrors the Sandhaan JobCard): green 80%+,
// amber 50-79%, neutral <50%.
const matchBadgeClasses = (score) => {
  if (score >= 80) return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
  if (score >= 50) return 'border-amber-400/50 bg-amber-500/15 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/60'
}

const actionButtonClasses =
  'cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/75 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white'

const SavedJobsTab = ({
  jobs,
  limit,
  onDelete,
  onClear,
  onStatusChange,
  deletingId,
  clearingId,
  statusUpdatingId,
}) => {
  const navigate = useNavigate()
  const list = Array.isArray(jobs) ? jobs : []

  return (
    <section className='flex flex-col gap-4'>
      <StorageCapacityBar label='Saved Jobs' used={list.length} limit={limit} />

      <header className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-[Poppins] text-lg font-bold text-white'>📌 Saved Jobs</h2>
        <button
          type='button'
          onClick={onClear}
          disabled={clearingId || list.length === 0}
          aria-label='Clear all saved jobs'
          title={
            list.length === 0
              ? 'No saved jobs to clear'
              : `Permanently delete ALL ${list.length} saved job${list.length === 1 ? '' : 's'}`
          }
          className='cursor-pointer rounded-full border border-orange-400/50 bg-orange-500/20 px-3 py-1.5 text-[11px] font-bold text-orange-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-orange-500/35 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0'
        >
          {clearingId ? '…' : '🧹 Clear Storage'}
        </button>
      </header>

      {list.length === 0 ? (
        <div className='rounded-2xl border border-dashed border-white/15 bg-white/5 p-8 text-center'>
          <p className='text-2xl' aria-hidden='true'>📌</p>
          <p className='mt-2 text-sm font-bold text-white/70'>No jobs saved yet</p>
          <p className='mx-auto mt-1 max-w-md text-xs leading-relaxed text-white/45'>
            Save jobs from Sandhaan (Save Job / Save JD / Save Both) — saved
            listings appear here with the 4-stage application tracker, Apply
            Now and one-click Karman / QuickCraft handoffs (per-user storage
            cap; identical listings bump the existing entry to the top).
          </p>
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          {list.map((job) => (
            <article
              key={job.jobId}
              className='group rounded-2xl border border-white/10 bg-slate-900/70 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-950/40 hover:ring-1 hover:ring-indigo-400/40'
            >
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div className='min-w-0 flex-1'>
                  <h3 className='truncate text-sm font-bold text-white' title={job.title}>
                    {job.title || 'Untitled job'}
                  </h3>
                  <div className='mt-1 flex flex-wrap items-center gap-2'>
                    {job.company ? (
                      <span className='rounded-full border border-indigo-300/40 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-100'>
                        {job.company}
                      </span>
                    ) : null}
                    {job.location ? (
                      <span className='rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/65'>
                        📍 {job.location}
                      </span>
                    ) : null}
                    {job.salary ? (
                      <span className='rounded-full border border-emerald-300/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-100'>
                        {job.salary}
                      </span>
                    ) : null}
                    <span className='text-[10px] text-white/40'>
                      saved {formatWhen(job.savedAt || job.updatedAt)}
                    </span>
                  </div>
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${matchBadgeClasses(Number(job.matchScore || 0))}`}
                    title='Karman Skill Match at save time'
                  >
                    {Number(job.matchScore || 0)}% match
                  </span>
                  <button
                    type='button'
                    onClick={() => onDelete(job.jobId)}
                    disabled={deletingId === job.jobId}
                    aria-label={`Delete saved job ${job.title || ''}`}
                    title='Delete this saved job'
                    className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:bg-rose-500/35 disabled:opacity-50'
                  >
                    {deletingId === job.jobId ? '…' : '🗑'}
                  </button>
                </div>
              </div>

              {/* Phase 5 (Task 3) — the interactive 4-stage application
                  status selector (Saved → Applied → Interviewing →
                  Rejected / Closed). The ACTIVE stage is the current state;
                  tapping any other stage PATCHes the status. */}
              <div className='mt-3 flex flex-wrap items-center gap-1.5'>
                {STATUS_STAGES.map((stage) => {
                  const active = job.status === stage.value
                  const busy = statusUpdatingId === job.jobId
                  return (
                    <button
                      key={stage.value}
                      type='button'
                      aria-pressed={active}
                      disabled={active || busy}
                      onClick={() => onStatusChange(job, stage.value)}
                      title={
                        active
                          ? `Current stage: ${stage.value}`
                          : busy
                            ? 'Updating status…'
                            : `Mark as ${stage.value}`
                      }
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition-all duration-200 ${
                        active ? stage.active : busy ? `${INACTIVE_STAGE} cursor-not-allowed opacity-50` : `${INACTIVE_STAGE} cursor-pointer`
                      }`}
                    >
                      {active ? '● ' : ''}
                      {stage.value}
                    </button>
                  )
                })}
                {job.appliedAt ? (
                  <span className='ml-1 text-[10px] text-indigo-200/70'>
                    applied · {formatWhen(job.appliedAt)}
                  </span>
                ) : null}
                {/* Phase 5 (Task 3) — the Applied Resume provenance badge:
                    rendered ONLY when the PATCH status flow recorded which
                    Vault resume version was submitted (appliedResumeId +
                    appliedResumeTitle from the /view_resume and
                    /karman_o_meter "Apply to Saved Job" dropdowns). */}
                {job.appliedResumeTitle ? (
                  <span
                    className='rounded-full border border-sky-300/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-100'
                    title={`Resume version submitted: ${job.appliedResumeTitle}${
                      job.appliedResumeId ? ` (resumeId ${job.appliedResumeId})` : ''
                    }`}
                  >
                    📄 Applied with: {job.appliedResumeTitle}
                  </span>
                ) : null}
              </div>

              <p className='mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-white/55'>
                {String(job.text || '').slice(0, 320)}
              </p>

              <div className='mt-3 flex flex-wrap gap-2'>
                <ApplyNowAnchor
                  job={job}
                  className={`${actionButtonClasses} border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 hover:text-emerald-100`}
                >
                  🔗 Apply Now
                </ApplyNowAnchor>
                <button
                  type='button'
                  onClick={() => navigate('/karman_o_meter', { state: { jd: job.text } })}
                  className={actionButtonClasses}
                >
                  🎯 Audit in Karman-o-Meter →
                </button>
                <button
                  type='button'
                  onClick={() => navigate('/quick_craft', { state: { jd: job.text } })}
                  className={actionButtonClasses}
                >
                  ⚡ Tailor in QuickCraft →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default SavedJobsTab