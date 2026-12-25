// Phase 3 (Task 4) — the shared storage capacity indicator rendered at the
// top of every Vault storage surface (Resume Storage · Cover Letter Storage ·
// JD Storage · Saved Jobs): an exact slot-usage badge ("4 / 10 slots used
// (40% Full)") + a fill-percentage progress bar. The limit is the user's
// per-bucket maxStorageLimit (GET /api/vault — default 10, hard ceiling 20);
// the tone shifts emerald → amber (≥70%) → rose (full) so a full bucket is
// unmistakable before the next "New Save in Vault" attempt.
const TONES = {
  full: {
    badge: 'border-rose-400/50 bg-rose-500/20 text-rose-100',
    bar: 'bg-rose-400',
  },
  high: {
    badge: 'border-amber-400/50 bg-amber-500/20 text-amber-100',
    bar: 'bg-amber-400',
  },
  ok: {
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100',
    bar: 'bg-emerald-400',
  },
}

const StorageCapacityBar = ({ label, used, limit }) => {
  const cap = Number.isFinite(Number(limit)) && Number(limit) >= 1 ? Math.floor(Number(limit)) : 10
  const count = Math.max(0, Math.floor(Number(Array.isArray(used) ? used.length : used) || 0))
  const percent = Math.min(100, Math.round((count / cap) * 100))
  const tone = percent >= 100 ? TONES.full : percent >= 70 ? TONES.high : TONES.ok
  return (
    <div className='flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='text-[10px] font-bold uppercase tracking-[0.18em] text-white/50'>
          {label} capacity
        </span>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${tone.badge}`}
          title={`${count} of ${cap} slots used (${percent}% full)`}
        >
          {count} / {cap} slots used ({percent}% Full)
        </span>
      </div>
      <div
        className='h-1.5 w-full overflow-hidden rounded-full bg-white/10'
        role='progressbar'
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label} storage capacity`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

export default StorageCapacityBar