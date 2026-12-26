// ---------------------------------------------------------------------------
// Phase 3B / Phase 5 — Sandhaan job card (right feed).
//
// Role title, company, location + work mode, salary, posted age and a
// color-coded Karman Skill Match % badge (green 80%+ · yellow 50-79% ·
// neutral <50%), matched-skill pills + a missing-count indicator, and the
// card actions: View Details (drawer), the THREE distinct Phase 5 saves —
// 💾 Save Job (savedJobs bucket; disables after success), 📋 Save JD (JD
// Storage bucket) and 💾💾 Save Both (atomic POST /api/sandhaan/save-both) —
// plus Apply Now (shared ApplyNowAnchor: target=_blank rel="noopener
// noreferrer" + the "Did you complete your application…?" tracking toast).
// ---------------------------------------------------------------------------
import { ApplyNowAnchor } from '../common/ApplyNowAnchor'

const MATCHED_PILL_LIMIT = 4

// Color-coded match badge: green 80%+, yellow 50-79%, neutral <50%.
const matchBadgeClasses = (score) => {
  if (score >= 80) return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
  if (score >= 50) return 'border-amber-400/50 bg-amber-500/15 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/60'
}

const postedAgeLabel = (job) => {
  const days = Number(job?.postedDaysAgo || 0)
  if (!job?.postedAt && days <= 0) return 'Just posted'
  if (days <= 0) return 'Today'
  if (days === 1) return '1 day ago'
  if (days < 30) return `${days} days ago`
  return `${Math.floor(days / 30)}mo ago`
}

const JobCard = ({ job, saved, onSaveJob, onSaveJd, onSaveBoth, onExpand }) => {
  const matched = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
  const missingCount = Array.isArray(job.missingSkills) ? job.missingSkills.length : 0

  return (
    <div className='rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur transition-all hover:border-emerald-400/30 hover:bg-white/[0.07]'>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <button
            type='button'
            onClick={() => onExpand(job)}
            className='block truncate text-left text-base text-white hover:text-emerald-300'
            title={job.title}
          >
            {job.title || 'Untitled role'}
          </button>
          <p className='mt-0.5 truncate font-[Sedgwick_Ave] text-sm text-white/70'>
            {job.company || 'Company N/A'}
            <span className='text-white/40'> · {job.location || 'Location N/A'}</span>
            {job.workMode && <span className='ml-1 text-[11px] text-teal-300/80'>({job.workMode})</span>}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${matchBadgeClasses(Number(job.matchScore || 0))}`}
          title='Karman Skill Match — coverage of the JD skills by your active pills'
        >
          {Number(job.matchScore || 0)}% match
        </span>
      </div>

      <div className='mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-[Sedgwick_Ave] text-xs text-white/60'>
        {job.salaryDisplay && <span className='text-teal-200/90'>{job.salaryDisplay}</span>}
        {job.jobType && <span>{job.jobType}</span>}
        <span>{postedAgeLabel(job)}</span>
        {job.source === 'jooble' && <span className='text-emerald-300/70'>via Jooble</span>}
      </div>

      {(matched.length > 0 || missingCount > 0) && (
        <div className='mt-3 flex flex-wrap items-center gap-1.5'>
          {matched.slice(0, MATCHED_PILL_LIMIT).map((skill) => (
            <span
              key={skill}
              className='rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-200'
            >
              ✓ {skill}
            </span>
          ))}
          {matched.length > MATCHED_PILL_LIMIT && (
            <span className='text-[11px] text-white/40'>+{matched.length - MATCHED_PILL_LIMIT} more</span>
          )}
          {missingCount > 0 && (
            <span className='rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-200/90'>
              +{missingCount} skill{missingCount === 1 ? '' : 's'} to boost
            </span>
          )}
        </div>
      )}

      <div className='mt-4 flex flex-wrap items-center gap-2'>
        <button
          type='button'
          onClick={() => onExpand(job)}
          className='rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/80 hover:bg-white/10 hover:text-white'
        >
          View Details
        </button>
        {/* Phase 5 (Task 2) — three DISTINCT save actions. */}
        <button
          type='button'
          onClick={() => onSaveJob(job)}
          disabled={saved}
          aria-disabled={saved}
          className={`rounded-xl px-4 py-2 text-xs transition-all ${
            saved
              ? 'cursor-default border border-emerald-400/30 bg-emerald-500/10 text-emerald-300/80'
              : 'border border-teal-400/40 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
          }`}
          title={saved ? 'Already in Vault Saved Jobs' : 'Save this job listing to Vault Saved Jobs'}
        >
          {saved ? 'Saved ✓' : '💾 Save Job'}
        </button>
        <button
          type='button'
          onClick={() => onSaveJd(job)}
          className='rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2 text-xs text-indigo-200 transition-all hover:bg-indigo-500/25'
          title='Save the JD text to Vault JD Storage (QuickCraft auto-select source)'
        >
          📋 Save JD
        </button>
        <button
          type='button'
          onClick={() => onSaveBoth(job)}
          className='rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 py-2 text-xs text-purple-200 transition-all hover:bg-purple-500/25'
          title='Atomically save the job to Saved Jobs AND the JD to JD Storage'
        >
          💾💾 Save Both
        </button>
        <ApplyNowAnchor
          job={job}
          className='rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs text-emerald-200 hover:bg-emerald-500/25'
        />
      </div>
    </div>
  )
}

export default JobCard