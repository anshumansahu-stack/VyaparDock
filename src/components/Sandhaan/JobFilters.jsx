// ---------------------------------------------------------------------------
// Phase 3B — Sandhaan Section B: pruned job filters (live-filtered against
// the backend's cached job batch — every change re-POSTs /api/sandhaan/search
// which serves the cached batch, never a new Jooble call).
//
//   Experience Level : Any / Fresher-Entry (0-1 yr) / Junior (1-3 yrs) /
//                     Mid-Senior (3+ yrs)   → entry / mid / senior
//   Salary Range     : Any / ₹5L+ / ₹10L+ / ₹18L+   → salaryMinLpa
//   Date Posted      : Any time / 24h / 3d / 7d / 30d → datePostedDays
//   Work Mode        : Any / Remote / Hybrid / On-site
// ---------------------------------------------------------------------------
const EXPERIENCE_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 'entry', label: 'Fresher / Entry (0–1 yr)' },
  { value: 'mid', label: 'Junior (1–3 yrs)' },
  { value: 'senior', label: 'Mid-Senior (3+ yrs)' },
]

const SALARY_OPTIONS = [
  { value: '', label: 'Any' },
  { value: '5', label: '₹5L+' },
  { value: '10', label: '₹10L+' },
  { value: '18', label: '₹18L+' },
]

const DATE_OPTIONS = [
  { value: '', label: 'Any time' },
  { value: '1', label: 'Last 24h' },
  { value: '3', label: 'Last 3 days' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
]

const WORK_MODE_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 'Remote', label: 'Remote' },
  { value: 'Hybrid', label: 'Hybrid' },
  { value: 'On-site', label: 'On-site' },
]

const FILTER_FIELDS = [
  { key: 'experienceLevel', label: 'Experience Level', options: EXPERIENCE_OPTIONS },
  { key: 'salaryMinLpa', label: 'Salary Range (LPA)', options: SALARY_OPTIONS },
  { key: 'datePostedDays', label: 'Date Posted', options: DATE_OPTIONS },
  { key: 'workMode', label: 'Work Mode', options: WORK_MODE_OPTIONS },
]

const SELECT_CLASS =
  'mt-1 w-full rounded-xl border border-white/10 bg-[#16282f] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400/60'

const JobFilters = ({ filters, onChange }) => {
  return (
    <div className='rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur'>
      <h2 className='text-lg text-white'>Refine Results</h2>
      <p className='mt-1 font-[Sedgwick_Ave] text-xs text-white/50'>
        Filters apply instantly against the cached job batch.
      </p>
      <div className='mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1'>
        {FILTER_FIELDS.map((field) => (
          <label key={field.key} className='block'>
            <span className='font-[Sedgwick_Ave] text-[11px] uppercase tracking-wide text-white/50'>
              {field.label}
            </span>
            <select
              value={String(filters[field.key] ?? '')}
              onChange={(event) => onChange(field.key, event.target.value)}
              className={SELECT_CLASS}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  )
}

export default JobFilters