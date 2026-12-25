// FINAL v2 — Tab 4: JD Storage (up to 10 saved job descriptions).
// Crisp interactive summary cards: derived Role/Company title, timestamp,
// clean multi-line preview snippet + 📋 Copy JD · 🎯 Analyze in Karman-o-
// Meter → · ⚡ Build in QuickCraft → · 🗑 Delete actions. The Karman /
// QuickCraft handoffs ride router state ({ jd }) — the target pages seed
// their JD textarea / Garud modal from it.
import { useNavigate } from 'react-router'
import { toast } from 'react-toastify'
// Phase 3 (Task 4) — the shared capacity indicator ("4 / 10 slots used
// (40% Full)") at the top of the storage surface.
import StorageCapacityBar from '../common/StorageCapacityBar'

const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

const actionButtonClasses =
  'cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/75 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white'

const JDStorageTab = ({ jds, limit, onDelete, onClear, deletingId, clearingId }) => {
  const navigate = useNavigate()
  const list = Array.isArray(jds) ? jds : []

  const copyJD = async (jd) => {
    try {
      await navigator.clipboard.writeText(String(jd?.text || ''))
      toast.success('JD copied to clipboard 📋')
    } catch {
      toast.error('Could not copy — your browser blocked clipboard access.')
    }
  }

  return (
    <section className='flex flex-col gap-4'>
      {/* Phase 3 (Task 4) — exact slot usage + fill percentage. */}
      <StorageCapacityBar label='JD Storage' used={list.length} limit={limit} />

      <header className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-[Poppins] text-lg font-bold text-white'>💼 JD Storage</h2>
        {/* Phase 3 (Task 1) — prominent orange bulk-clear (strict Swal gate). */}
        <button
          type='button'
          onClick={onClear}
          disabled={clearingId || list.length === 0}
          aria-label='Clear all saved JDs'
          title={
            list.length === 0
              ? 'No saved JDs to clear'
              : `Permanently delete ALL ${list.length} saved JD${list.length === 1 ? '' : 's'}`
          }
          className='cursor-pointer rounded-full border border-orange-400/50 bg-orange-500/20 px-3 py-1.5 text-[11px] font-bold text-orange-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-orange-500/35 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0'
        >
          {clearingId ? '…' : '🧹 Clear Storage'}
        </button>
      </header>

      {list.length === 0 ? (
        <div className='rounded-2xl border border-dashed border-white/15 bg-white/5 p-8 text-center'>
          <p className='text-2xl' aria-hidden='true'>💼</p>
          <p className='mt-2 text-sm font-bold text-white/70'>No job descriptions saved yet</p>
          <p className='mx-auto mt-1 max-w-md text-xs leading-relaxed text-white/45'>
            Save one from QuickCraft's Garud modal or Karman-o-Meter — the
            "Save this JD?" prompts appear after you analyze or auto-pick a new
            JD. Identical text bumps the existing entry to the top (max 10).
          </p>
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          {list.map((jd) => (
            <article
              key={jd.id}
              className='group rounded-2xl border border-white/10 bg-slate-900/70 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-950/40 hover:ring-1 hover:ring-indigo-400/40'
            >
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div className='min-w-0 flex-1'>
                  <h3 className='truncate text-sm font-bold text-white' title={jd.title}>
                    {jd.title || 'Untitled JD'}
                  </h3>
                  <div className='mt-1 flex flex-wrap items-center gap-2'>
                    {jd.company ? (
                      <span className='rounded-full border border-indigo-300/40 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-100'>
                        {jd.company}
                      </span>
                    ) : null}
                    <span className='text-[10px] text-white/40'>{formatWhen(jd.updatedAt)}</span>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={() => onDelete(jd.id)}
                  disabled={deletingId === jd.id}
                  aria-label={`Delete saved JD ${jd.title || ''}`}
                  title='Delete this saved JD'
                  className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:bg-rose-500/35 disabled:opacity-50'
                >
                  {deletingId === jd.id ? '…' : '🗑'}
                </button>
              </div>
              <p className='mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-white/55'>
                {String(jd.text || '').slice(0, 320)}
              </p>
              <div className='mt-3 flex flex-wrap gap-2'>
                <button type='button' onClick={() => copyJD(jd)} className={actionButtonClasses}>
                  📋 Copy JD
                </button>
                <button
                  type='button'
                  onClick={() => navigate('/karman_o_meter', { state: { jd: jd.text } })}
                  className={actionButtonClasses}
                >
                  🎯 Analyze in Karman-o-Meter →
                </button>
                <button
                  type='button'
                  onClick={() => navigate('/quick_craft', { state: { jd: jd.text } })}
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

export default JDStorageTab