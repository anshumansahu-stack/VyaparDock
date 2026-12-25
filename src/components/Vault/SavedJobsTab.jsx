// Phase 3 (Tasks 1/4) — Tab 5: Saved Jobs. Sandhaan's one-click job saves
// land here (POST /api/vault/jobs — per-user maxStorageLimit cap, 409 when
// full, apply-URL/text dedupe bump-to-top). Crisp summary cards mirror the
// JD Storage pattern: role/company/location/salary chips, timestamp, the
// deterministically composed JD snippet + 🎯 Karman / ⚡ QuickCraft handoffs
// (router state { jd }) and a 🗑 Delete (confirmed upstream). The header
// carries the shared StorageCapacityBar + the prominent orange "🧹 Clear
// Storage" bulk-clear button (strict SweetAlert2 confirmation, Task 1).
import { useNavigate } from 'react-router'
import StorageCapacityBar from '../common/StorageCapacityBar'

const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

const actionButtonClasses =
  'cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/75 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white'

const SavedJobsTab = ({ jobs, limit, onDelete, onClear, deletingId, clearingId }) => {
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
            Hit the save action on any Sandhaan job card — saved listings appear
            here with one-click Karman / QuickCraft handoffs (per-user storage
            cap, identical listings bump the existing entry to the top).
          </p>
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          {list.map((job) => (
            <article
              key={job.id}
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
                    <span className='text-[10px] text-white/40'>{formatWhen(job.updatedAt)}</span>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={() => onDelete(job.id)}
                  disabled={deletingId === job.id}
                  aria-label={`Delete saved job ${job.title || ''}`}
                  title='Delete this saved job'
                  className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:bg-rose-500/35 disabled:opacity-50'
                >
                  {deletingId === job.id ? '…' : '🗑'}
                </button>
              </div>
              <p className='mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-white/55'>
                {String(job.text || '').slice(0, 320)}
              </p>
              <div className='mt-3 flex flex-wrap gap-2'>
                {job.url ? (
                  <a
                    href={job.url}
                    target='_blank'
                    rel='noreferrer noopener'
                    className={actionButtonClasses}
                  >
                    🔗 Apply
                  </a>
                ) : null}
                <button
                  type='button'
                  onClick={() => navigate('/karman_o_meter', { state: { jd: job.text } })}
                  className={actionButtonClasses}
                >
                  🎯 Analyze in Karman-o-Meter →
                </button>
                <button
                  type='button'
                  onClick={() => navigate('/quick_craft', { state: { jd: job.text } })}
                  className={actionButtonClasses}
                >
                  ⚡ Build in QuickCraft →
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