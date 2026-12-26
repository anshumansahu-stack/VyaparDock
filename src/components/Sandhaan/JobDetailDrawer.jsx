// ---------------------------------------------------------------------------
// Phase 3B — Sandhaan expandable Job Role window (right-side drawer).
//
// Full job description + company/salary/location metadata + the Karman Skill
// Gap Breakdown:
//   • Matched Skills (green pills) — vault/active-pill skills that matched.
//   • "Add these skills to boost your match" — actionable canonical missing
//     pills; clicking one test-adds it to the active search pills (the
//     projected match boost lands on the next cached re-score).
// CTAs (Phase 5 — three distinct saves + handoffs + tracked Apply Now):
// 💾 Save Job (savedJobs) · 📋 Save JD (JD Storage) · 💾💾 Save Both (atomic
// save-both) · Tailor Resume in QuickCraft (saves the JD when needed, then
// navigates with the established { jd } router state for Garud Auto-Pick) ·
// Open in Karman-o-Meter ({ jd } handoff) · Apply Now (shared ApplyNowAnchor:
// target=_blank rel="noopener noreferrer" + the application-tracking toast).
// ---------------------------------------------------------------------------
import { ApplyNowAnchor } from '../common/ApplyNowAnchor'
import { composeJdText } from './sandhaanApi'

const JobDetailDrawer = ({
  job,
  saved,
  onSaveJob,
  onSaveJd,
  onSaveBoth,
  onClose,
  onAddMissingSkill,
  onTailorInQuickCraft,
  onOpenInKarman,
}) => {
  if (!job) return null
  const matched = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
  const missing = Array.isArray(job.missingSkills) ? job.missingSkills : []
  const applyUrl = String(job.applyUrl || '').trim()
  const jdText = composeJdText(job)

  return (
    <div className='fixed inset-0 z-50 flex justify-end'>
      {/* Backdrop */}
      <button
        type='button'
        aria-label='Close job details'
        onClick={onClose}
        className='absolute inset-0 bg-black/60 backdrop-blur-sm'
      />

      {/* Drawer panel */}
      <aside className='relative z-10 flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-gradient-to-b from-[#0f2027] to-[#203a43] shadow-2xl'>
        <header className='flex items-start justify-between gap-3 border-b border-white/10 px-6 py-5'>
          <div className='min-w-0'>
            <h2 className='text-xl leading-tight text-white'>{job.title || 'Untitled role'}</h2>
            <p className='mt-1 font-[Sedgwick_Ave] text-sm text-white/70'>
              {job.company || 'Company N/A'}
              {job.location && <span className='text-white/50'> · {job.location}</span>}
              {job.workMode && <span className='ml-1 text-[11px] text-teal-300/80'>({job.workMode})</span>}
            </p>
            <div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 font-[Sedgwick_Ave] text-xs text-white/60'>
              {job.salaryDisplay && <span className='text-teal-200/90'>{job.salaryDisplay}</span>}
              {job.jobType && <span>{job.jobType}</span>}
              {job.experienceLevel && <span>{job.experienceLevel} level</span>}
              <span className='rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-emerald-300'>
                {Number(job.matchScore || 0)}% match
              </span>
            </div>
          </div>
          <button
            type='button'
            onClick={onClose}
            aria-label='Close'
            className='shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-white/70 hover:bg-white/10 hover:text-white'
          >
            ✕
          </button>
        </header>

        <div className='flex-1 overflow-y-auto px-6 py-5 no-scrollbar'>
          {/* Full description */}
          <section>
            <h3 className='text-sm uppercase tracking-wide text-white/50'>Job Description</h3>
            <p className='mt-2 whitespace-pre-wrap font-[Sedgwick_Ave] text-sm leading-relaxed text-white/80'>
              {job.description || 'No description provided for this listing.'}
            </p>
          </section>

          {/* Karman Skill Gap Breakdown */}
          <section className='mt-6'>
            <h3 className='text-sm uppercase tracking-wide text-white/50'>Karman Skill Gap Breakdown</h3>
            {matched.length > 0 && (
              <div className='mt-3'>
                <p className='font-[Sedgwick_Ave] text-xs text-emerald-300/90'>
                  Matched skills ({matched.length})
                </p>
                <div className='mt-1.5 flex flex-wrap gap-1.5'>
                  {matched.map((skill) => (
                    <span
                      key={skill}
                      className='rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-200'
                    >
                      ✓ {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {missing.length > 0 && (
              <div className='mt-4'>
                <p className='font-[Sedgwick_Ave] text-xs text-amber-300/90'>
                  Add these skills to boost your match ({missing.length})
                </p>
                <div className='mt-1.5 flex flex-wrap gap-1.5'>
                  {missing.map((skill) => (
                    <button
                      key={skill}
                      type='button'
                      onClick={() => onAddMissingSkill(skill)}
                      title='Test-add this skill to your active search pills'
                      className='rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-200 transition-all hover:bg-amber-500/25 hover:text-amber-100'
                    >
                      + {skill}
                    </button>
                  ))}
                </div>
                <p className='mt-1.5 font-[Sedgwick_Ave] text-[11px] text-white/40'>
                  Tap a pill to test-add it to your active skills — match scores re-rank instantly.
                </p>
              </div>
            )}
            {matched.length === 0 && missing.length === 0 && (
              <p className='mt-2 font-[Sedgwick_Ave] text-xs text-white/40'>
                No extractable canonical skills were found in this JD — add skills via the left panel
                to start matching.
              </p>
            )}
          </section>

          {/* Vault source context (when the backend attributed matched skills) */}
          {Array.isArray(job.sourceVaultEntryLabels) && job.sourceVaultEntryLabels.length > 0 && (
            <section className='mt-6'>
              <h3 className='text-sm uppercase tracking-wide text-white/50'>From your Vault</h3>
              <div className='mt-1.5 flex flex-wrap gap-1.5'>
                {job.sourceVaultEntryLabels.map((label, index) => (
                  <span
                    key={`${label}-${index}`}
                    className='rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] text-sky-200'
                  >
                    {label || (job.sourceVaultEntries && job.sourceVaultEntries[index]) || 'Vault entry'}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Drawer CTAs — Phase 5 (Task 2): three distinct saves + handoffs + tracked Apply Now */}
        <footer className='grid grid-cols-1 gap-2 border-t border-white/10 px-6 py-4 sm:grid-cols-2'>
          <button
            type='button'
            onClick={() => onSaveJob(job)}
            disabled={saved}
            aria-disabled={saved}
            className={`rounded-xl px-4 py-2.5 text-xs transition-all ${
              saved
                ? 'cursor-default border border-emerald-400/30 bg-emerald-500/10 text-emerald-300/80'
                : 'border border-teal-400/40 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
            }`}
            title={saved ? 'Already in Vault Saved Jobs' : 'Save this job listing to Vault Saved Jobs'}
          >
            {saved ? 'Saved to Vault ✓' : '💾 Save Job'}
          </button>
          <button
            type='button'
            onClick={() => onSaveJd(job)}
            className='rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2.5 text-xs text-indigo-200 hover:bg-indigo-500/25'
            title='Save the JD text to Vault JD Storage (QuickCraft auto-select source)'
          >
            📋 Save JD
          </button>
          <button
            type='button'
            onClick={() => onSaveBoth(job)}
            className='rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 py-2.5 text-xs text-purple-200 hover:bg-purple-500/25'
            title='Atomically save the job to Saved Jobs AND the JD to JD Storage'
          >
            💾💾 Save Both
          </button>
          <button
            type='button'
            onClick={() => onTailorInQuickCraft(job, jdText)}
            className='rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 py-2.5 text-xs text-purple-200 hover:bg-purple-500/25'
          >
            Tailor Resume in QuickCraft
          </button>
          <button
            type='button'
            onClick={() => onOpenInKarman(jdText)}
            className='rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-white/80 hover:bg-white/10 hover:text-white'
          >
            Open in Karman-o-Meter
          </button>
          {applyUrl ? (
            <ApplyNowAnchor
              job={job}
              className='rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-center text-xs text-emerald-200 hover:bg-emerald-500/25'
            >
              Apply Now ↗
            </ApplyNowAnchor>
          ) : (
            <span className='rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center text-xs text-white/35'>
              No external apply link
            </span>
          )}
        </footer>
      </aside>
    </div>
  )
}

export default JobDetailDrawer