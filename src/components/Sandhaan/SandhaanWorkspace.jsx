// ---------------------------------------------------------------------------
// Phase 3B — Sandhaan (VyaparSearch) 2-column Job Search & Vault Skill-Matching
// Workspace. The /sandhaan route morphs the Navbar brand suffix to "Search."
// (VyaparSearch) via the existing brand-morph map.
//
//   • Top search bar (role/keywords/company + location + job type) and the
//     quick 1-click chips (Remote · Entry Level · Matched to My Skills ·
//     Clear All).
//   • Left 1/3: SkillPanel ("Skills That I Have" — vault skillBags + custom
//     library search, tap-to-toggle pills, 80%+ high-fit switch) and JobFilters
//     (experience / salary / date-posted / work-mode).
//   • Right 2/3: the job feed (count + cache/source pill + Sort By) with
//     JobCards and the expandable JobDetailDrawer (Karman skill-gap breakdown
//     + Save / QuickCraft / Karman-o-Meter / Apply CTAs).
//
// Every pill/filter/sort change re-POSTs /api/sandhaan/search — the backend's
// on-demand lazy Jooble cache (30-min TTL, normalized (query, location) key)
// guarantees zero extra upstream calls for those toggles.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import { capitalizeTag, sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils'
import {
  fetchProfileSkills,
  jobSaveKey,
  saveBothToVault,
  saveJdToVault,
  saveJobToVault,
  searchJobs,
} from './sandhaanApi'
import JobCard from './JobCard'
import JobDetailDrawer from './JobDetailDrawer'
import JobFilters from './JobFilters'
import SkillPanel from './SkillPanel'

const JOB_TYPE_OPTIONS = ['All Types', 'Full-time', 'Internship', 'Contract']

const SORT_OPTIONS = [
  { value: 'best_match', label: 'Best Match %' },
  { value: 'recent', label: 'Most Recent' },
  { value: 'salary_high', label: 'Highest Salary' },
]

const DEFAULT_FILTERS = { experienceLevel: '', salaryMinLpa: '', datePostedDays: '', workMode: '' }

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/35 outline-none focus:border-emerald-400/60'

// The single source of truth for the ACTIVE pill list: vault + custom skills
// minus the session-locally disabled (tap-toggled) ones, deduped case-
// insensitively in first-seen order.
const computeActiveSkills = (profile, custom, disabled) => {
  const disabledSet = new Set(disabled.map((skill) => String(skill).toLowerCase()))
  const seen = new Set()
  const merged = []
  for (const skill of [...profile, ...custom]) {
    const key = String(skill).toLowerCase()
    if (skill && !disabledSet.has(key) && !seen.has(key)) {
      seen.add(key)
      merged.push(skill)
    }
  }
  return merged
}

const SandhaanWorkspace = () => {
  const navigate = useNavigate()

  // --- Search bar (draft inputs + committed state) --------------------------
  const [queryInput, setQueryInput] = useState('')
  const [locationInput, setLocationInput] = useState('')
  const [jobTypeInput, setJobTypeInput] = useState('All Types')
  const [committed, setCommitted] = useState({ query: '', location: '', jobType: null })

  // --- Skill pill engine -----------------------------------------------------
  const [guestMode, setGuestMode] = useState(false)
  const [profileSkills, setProfileSkills] = useState([])
  const [customSkills, setCustomSkills] = useState([])
  const [disabledSkills, setDisabledSkills] = useState([])
  const [minMatch80, setMinMatch80] = useState(false)

  // --- Pruned filters + sort + pagination ------------------------------------
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [sortBy, setSortBy] = useState('best_match')
  const [page, setPage] = useState(1)

  // --- Results + UI state ------------------------------------------------------
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(true)
  const [searchError, setSearchError] = useState('')
  const [savedKeys, setSavedKeys] = useState([])
  const [expandedJob, setExpandedJob] = useState(null)

  // Stale-response guard: only the newest search may write results.
  const requestIdRef = useRef(0)

  const activeSkills = useMemo(() => {
    const disabled = new Set(disabledSkills.map((skill) => String(skill).toLowerCase()))
    const seen = new Set()
    const merged = []
    for (const skill of [...profileSkills, ...customSkills]) {
      const key = String(skill).toLowerCase()
      if (skill && !disabled.has(key) && !seen.has(key)) {
        seen.add(key)
        merged.push(skill)
      }
    }
    return merged
  }, [profileSkills, customSkills, disabledSkills])

  // Vault skills on mount — a 401 simply means guest (guardrail banner).
  useEffect(() => {
    let cancelled = false
    fetchProfileSkills()
      .then((data) => {
        if (cancelled) return
        setGuestMode(Boolean(data.guest))
        setProfileSkills(data.skills)
      })
      .catch(() => {
        if (!cancelled) {
          setGuestMode(true)
          setProfileSkills([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  // executeSearch — the ONE search choke point. It is handler-driven (never
  // an effect body) so no setState runs synchronously inside an effect; every
  // pill/filter/sort/page change calls it with the fully-computed next state.
  // The backend serves its lazy-cached batch, so rapid toggles cost zero
  // extra Jooble calls. The stale-response guard keeps only the newest search.
  const executeSearch = useCallback((next) => {
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setLoading(true)
    const payload = {
      query: next.committed.query,
      location: next.committed.location,
      jobType: next.committed.jobType,
      experienceLevel: next.filters.experienceLevel || null,
      salaryMinLpa: next.filters.salaryMinLpa === '' ? null : Number(next.filters.salaryMinLpa),
      datePostedDays: next.filters.datePostedDays === '' ? null : Number(next.filters.datePostedDays),
      workMode: next.filters.workMode || null,
      activeSkills: next.activeSkills,
      minMatchScore: next.minMatch80 ? 80 : 0,
      sortBy: next.sortBy,
      page: next.page,
      pageSize: 15,
    }
    searchJobs(payload)
      .then((data) => {
        if (requestIdRef.current !== requestId) return
        setResults(data)
        setSearchError('')
      })
      .catch((error) => {
        if (requestIdRef.current !== requestId) return
        setSearchError(error.message || 'Job search failed. Please try again.')
      })
      .finally(() => {
        if (requestIdRef.current === requestId) setLoading(false)
      })
  }, [])

  // The ONLY effect-driven search: the initial mount browse. The kickoff is
  // deferred through a timer callback (an external-system boundary — the
  // pattern react-hooks/set-state-in-effect endorses), so no setState ever
  // runs synchronously in the effect body; StrictMode's double mount simply
  // clears and re-arms the timer (exactly one search).
  useEffect(() => {
    const timer = setTimeout(() => {
      executeSearch({
        committed: { query: '', location: '', jobType: null },
        filters: DEFAULT_FILTERS,
        activeSkills: [],
        minMatch80: false,
        sortBy: 'best_match',
        page: 1,
      })
    }, 0)
    return () => clearTimeout(timer)
  }, [executeSearch])

  // --- Handlers (every mutation re-runs the search through executeSearch) -----
  const handleSearch = (event) => {
    event.preventDefault()
    const nextCommitted = {
      query: queryInput.trim(),
      location: locationInput.trim(),
      jobType: jobTypeInput === 'All Types' ? null : jobTypeInput,
    }
    setCommitted(nextCommitted)
    setPage(1)
    executeSearch({
      committed: nextCommitted, filters, activeSkills,
      minMatch80, sortBy, page: 1,
    })
  }

  const handleFilterChange = (key, value) => {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    setPage(1)
    executeSearch({
      committed, filters: nextFilters, activeSkills,
      minMatch80, sortBy, page: 1,
    })
  }

  const handleToggleMinMatch = () => {
    const nextMinMatch = !minMatch80
    setMinMatch80(nextMinMatch)
    executeSearch({
      committed, filters, activeSkills,
      minMatch80: nextMinMatch, sortBy, page,
    })
  }

  const handleSortChange = (value) => {
    setSortBy(value)
    setPage(1)
    executeSearch({
      committed, filters, activeSkills,
      minMatch80, sortBy: value, page: 1,
    })
  }

  const handlePageChange = (nextPage) => {
    setPage(nextPage)
    executeSearch({
      committed, filters, activeSkills,
      minMatch80, sortBy, page: nextPage,
    })
  }

  // QuickCraft-style tap-to-toggle: dims/restores a pill WITHOUT touching the
  // Vault (the removal is session-local only) and re-scores immediately.
  const handleToggleSkill = (skill) => {
    const key = String(skill).toLowerCase()
    const isDisabled = disabledSkills.some((item) => String(item).toLowerCase() === key)
    const nextDisabled = isDisabled
      ? disabledSkills.filter((item) => String(item).toLowerCase() !== key)
      : [...disabledSkills, skill]
    setDisabledSkills(nextDisabled)
    executeSearch({
      committed, filters,
      activeSkills: computeActiveSkills(profileSkills, customSkills, nextDisabled),
      minMatch80, sortBy, page,
    })
  }

  const handleAddCustomTags = (tags) => {
    const newKeys = new Set(tags.map((tag) => String(tag).toLowerCase()))
    const seenCustom = new Set(customSkills.map((tag) => String(tag).toLowerCase()))
    const nextCustom = [
      ...customSkills,
      ...tags.filter((tag) => !seenCustom.has(String(tag).toLowerCase())),
    ]
    // A newly added pill must never stay dimmed by an old toggle.
    const nextDisabled = disabledSkills.filter(
      (item) => !newKeys.has(String(item).toLowerCase())
    )
    setCustomSkills(nextCustom)
    setDisabledSkills(nextDisabled)
    executeSearch({
      committed, filters,
      activeSkills: computeActiveSkills(profileSkills, nextCustom, nextDisabled),
      minMatch80, sortBy, page,
    })
  }

  // Drawer "add these skills to boost your match" — test-add a canonical JD
  // skill through the same client-side canonical pipeline (invariant #3).
  const handleAddMissingSkill = (skill) => {
    const raw = String(skill || '').trim()
    if (!raw) return
    const sanitized = sanitizeSkillTagList([raw])
    const tags = (sanitized.length ? sanitized : [raw]).map(capitalizeTag)
    handleAddCustomTags(tags)
    toast.info(`${tags.join(', ')} test-added to your active pills — re-matching...`)
  }

  // Phase 5 (Task 2) — the THREE distinct save actions shared by the job
  // card and the detail drawer. `savedKeys` tracks "this listing is in Vault
  // Saved Jobs" (set by Save Job / Save Both — NOT by Save JD, which feeds
  // the separate JD Storage bucket).
  const handleSaveJob = async (job) => {
    const key = jobSaveKey(job)
    if (savedKeys.includes(key)) return
    try {
      await saveJobToVault(job)
      setSavedKeys((prev) => [...prev, key])
      // Phase 3 — one-click job saves land in the dedicated Saved Jobs
      // bucket (Vault → 📌 Saved Jobs tab), not the pasted-JD bucket.
      toast.success('Saved to Vault — Saved Jobs 📌')
    } catch (error) {
      toast.error(error.message || 'Could not save this job to your Vault.')
    }
  }

  // "Save JD" — the composed JD text into JD Storage (the QuickCraft Garud
  // auto-select source); the listing itself is NOT marked as a saved job.
  const handleSaveJd = async (job) => {
    try {
      await saveJdToVault(job)
      toast.success('JD saved to Vault — JD Storage 💼')
    } catch (error) {
      toast.error(error.message || 'Could not save this JD to your Vault.')
    }
  }

  // "Save Both" — ONE atomic request: the job into Saved Jobs AND the JD
  // text into JD Storage (POST /api/sandhaan/save-both).
  const handleSaveBoth = async (job) => {
    const key = jobSaveKey(job)
    try {
      await saveBothToVault(job)
      if (!savedKeys.includes(key)) setSavedKeys((prev) => [...prev, key])
      toast.success('Job + JD saved to your Vault ✓')
    } catch (error) {
      toast.error(error.message || 'Could not save this job to your Vault.')
    }
  }

  const handleOpenInKarman = (jdText) => {
    setExpandedJob(null)
    navigate('/karman_o_meter', { state: { jd: jdText } })
  }

  // QuickCraft handoff: pre-save the JD into JD Storage when needed (the
  // Garud auto-select modal reads savedJDs — Phase 5 fix: the pre-save used
  // to land the listing in Saved Jobs instead), then navigate with the
  // established { jd } router state (QuickCraftWorkspace → Garud Auto-Pick).
  const handleTailorInQuickCraft = async (job, jdText) => {
    try {
      await saveJdToVault(job)
    } catch {
      toast.warning('Could not pre-save this JD — opening QuickCraft anyway.')
    }
    setExpandedJob(null)
    navigate('/quick_craft', { state: { jd: jdText } })
  }

  // --- Derived UI state ---------------------------------------------------------
  const remoteActive = filters.workMode === 'Remote'
  const entryActive = filters.experienceLevel === 'entry'
  const filtersActive = Boolean(
    committed.query || committed.location || committed.jobType ||
    filters.experienceLevel || filters.salaryMinLpa || filters.datePostedDays ||
    filters.workMode || minMatch80
  )

  const handleClearAll = () => {
    setQueryInput('')
    setLocationInput('')
    setJobTypeInput('All Types')
    setCommitted({ query: '', location: '', jobType: null })
    setFilters(DEFAULT_FILTERS)
    setMinMatch80(false)
    setSortBy('best_match')
    setPage(1)
    executeSearch({
      committed: { query: '', location: '', jobType: null },
      filters: DEFAULT_FILTERS, activeSkills,
      minMatch80: false, sortBy: 'best_match', page: 1,
    })
  }

  const jobs = Array.isArray(results?.jobs) ? results.jobs : []
  const total = Number(results?.total || 0)
  const pageSize = Number(results?.pageSize || 15)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const skillsEmpty = profileSkills.length === 0 && customSkills.length === 0

  const sourcePill = (() => {
    if (!results) return null
    const provider = results.provider
    if (provider === 'jooble') {
      return results.cached
        ? { label: 'Cached via Jooble', classes: 'border-sky-400/40 bg-sky-500/10 text-sky-200' }
        : { label: 'Live via Jooble', classes: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' }
    }
    if (provider === 'adzuna') {
      return results.cached
        ? { label: 'Cached via Adzuna', classes: 'border-sky-400/40 bg-sky-500/10 text-sky-200' }
        : { label: 'Live via Adzuna', classes: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' }
    }
    return { label: 'Seeded dataset', classes: 'border-white/15 bg-white/5 text-white/60' }
  })()

  const CHIP_BASE =
    'rounded-full border px-3.5 py-1.5 text-xs transition-all'

  return (
    <div className='min-h-[calc(100vh-5rem)] w-full bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] px-4 py-8 font-[Braah_One] text-white lg:px-10'>
      <div className='mx-auto max-w-[1400px]'>
        {/* Page header */}
        <header className='mb-6'>
          <h1 className='text-3xl leading-tight'>
            Sandhaan <span className='text-purple-500'>— Job Search &amp; Skill Matching</span>
          </h1>
          <p className='mt-1 font-[Sedgwick_Ave] text-sm text-white/50'>
            Live job discovery re-ranked by your Vault skill bags — Karman-o-Meter match scores on every card.
          </p>
        </header>

        {/* Guest / empty-vault guardrail banner */}
        {skillsEmpty && (
          <div className='mb-5 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-5 py-3.5'>
            <p className='font-[Sedgwick_Ave] text-sm text-amber-100/90'>
              🔒 You have no skills yet. Populate your profile at{' '}
              <Link to='/vault' className='font-semibold text-amber-200 underline underline-offset-2 hover:text-amber-100'>
                /vault
              </Link>{' '}
              or add skills directly via the <strong className='text-amber-200'>Skills That I Have</strong> search
              box below — keyword &amp; location job search works fully either way.
            </p>
          </div>
        )}

        {/* Top search bar */}
        <form
          onSubmit={handleSearch}
          className='rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur'
        >
          <div className='grid grid-cols-1 gap-3 lg:grid-cols-[1.2fr_1.2fr_auto_auto]'>
            <input
              type='text'
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder='Role / Keywords / Company'
              aria-label='Role, keywords or company'
              className={INPUT_CLASS}
            />
            <input
              type='text'
              value={locationInput}
              onChange={(event) => setLocationInput(event.target.value)}
              placeholder='Location (e.g. Bengaluru, Hyderabad, Remote)'
              aria-label='Location'
              className={INPUT_CLASS}
            />
            <select
              value={jobTypeInput}
              onChange={(event) => setJobTypeInput(event.target.value)}
              aria-label='Job type'
              className='rounded-xl border border-white/10 bg-[#16282f] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60'
            >
              {JOB_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <button
              type='submit'
              className='rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-8 py-2.5 text-sm text-emerald-100 transition-all hover:bg-emerald-500/30 active:scale-95'
            >
              Search
            </button>
          </div>

          {/* Quick 1-click chips */}
          <div className='mt-3 flex flex-wrap items-center gap-2'>
            <button
              type='button'
              onClick={() => handleFilterChange('workMode', remoteActive ? '' : 'Remote')}
              className={`${CHIP_BASE} ${
                remoteActive
                  ? 'border-teal-400/60 bg-teal-500/25 text-teal-100'
                  : 'border-white/15 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
              }`}
            >
              🌍 Remote
            </button>
            <button
              type='button'
              onClick={() => handleFilterChange('experienceLevel', entryActive ? '' : 'entry')}
              className={`${CHIP_BASE} ${
                entryActive
                  ? 'border-teal-400/60 bg-teal-500/25 text-teal-100'
                  : 'border-white/15 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
              }`}
            >
              🎓 Entry Level
            </button>
            <button
              type='button'
              onClick={handleToggleMinMatch}
              className={`${CHIP_BASE} ${
                minMatch80
                  ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                  : 'border-white/15 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
              }`}
            >
              ✨ Matched to My Skills
            </button>
            {filtersActive && (
              <button
                type='button'
                onClick={handleClearAll}
                className={`${CHIP_BASE} border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20`}
              >
                ✕ Clear All
              </button>
            )}
          </div>
        </form>

        {/* 2-column workspace */}
        <div className='mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3'>
          {/* Left sidebar (1/3) */}
          <div className='space-y-6 lg:col-span-1'>
            <SkillPanel
              profileSkills={profileSkills}
              customSkills={customSkills}
              disabledSkills={disabledSkills}
              onToggleSkill={handleToggleSkill}
              onAddCustomTags={handleAddCustomTags}
              minMatch80={minMatch80}
              onToggleMinMatch={handleToggleMinMatch}
              guestMode={guestMode}
            />
            <JobFilters filters={filters} onChange={handleFilterChange} />
          </div>

          {/* Right feed (2/3) */}
          <div className='lg:col-span-2'>
            {/* Feed header: count + cache/source pill + sort */}
            <div className='mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-3.5 backdrop-blur'>
              <div className='flex flex-wrap items-center gap-3'>
                <span className='text-sm text-white/80'>
                  {loading && !results
                    ? 'Searching…'
                    : `${total} matching job${total === 1 ? '' : 's'}`}
                </span>
                {sourcePill && (
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] ${sourcePill.classes}`}>
                    {sourcePill.label}
                  </span>
                )}
              </div>
              <label className='flex items-center gap-2'>
                <span className='font-[Sedgwick_Ave] text-[11px] uppercase tracking-wide text-white/50'>Sort By</span>
                <select
                  value={sortBy}
                  onChange={(event) => handleSortChange(event.target.value)}
                  className='rounded-xl border border-white/10 bg-[#16282f] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400/60'
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* Feed states */}
            {searchError && (
              <div className='rounded-2xl border border-rose-400/30 bg-rose-500/10 px-5 py-4'>
                <p className='font-[Sedgwick_Ave] text-sm text-rose-200'>{searchError}</p>
              </div>
            )}
            {!searchError && loading && (
              <div className='space-y-4'>
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className='h-36 animate-pulse rounded-2xl border border-white/10 bg-white/5'
                  />
                ))}
              </div>
            )}
            {!searchError && !loading && jobs.length === 0 && (
              <div className='rounded-2xl border border-white/10 bg-white/5 px-6 py-12 text-center'>
                <p className='text-4xl'>🔍</p>
                <p className='mt-3 text-white/70'>No jobs match your search yet.</p>
                <p className='mt-1 font-[Sedgwick_Ave] text-xs text-white/40'>
                  Try broader keywords, a different location, or clear the 80%+ match toggle.
                </p>
              </div>
            )}
            {!searchError && !loading && jobs.length > 0 && (
              <div className='space-y-4'>
                {jobs.map((job) => (
                  <JobCard
                    key={job.id || `${job.company}-${job.title}`}
                    job={job}
                    saved={savedKeys.includes(jobSaveKey(job))}
                    onSaveJob={handleSaveJob}
                    onSaveJd={handleSaveJd}
                    onSaveBoth={handleSaveBoth}
                    onExpand={setExpandedJob}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {!searchError && !loading && totalPages > 1 && (
              <div className='mt-5 flex items-center justify-center gap-3'>
                <button
                  type='button'
                  disabled={page <= 1}
                  aria-disabled={page <= 1}
                  onClick={() => handlePageChange(Math.max(1, page - 1))}
                  className='rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/75 hover:bg-white/10 disabled:opacity-40'
                >
                  ← Prev
                </button>
                <span className='font-[Sedgwick_Ave] text-xs text-white/60'>
                  Page {page} of {totalPages}
                </span>
                <button
                  type='button'
                  disabled={page >= totalPages}
                  aria-disabled={page >= totalPages}
                  onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
                  className='rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/75 hover:bg-white/10 disabled:opacity-40'
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Job Role window */}
      {expandedJob && (
        <JobDetailDrawer
          job={expandedJob}
          saved={savedKeys.includes(jobSaveKey(expandedJob))}
          onSaveJob={handleSaveJob}
          onSaveJd={handleSaveJd}
          onSaveBoth={handleSaveBoth}
          onClose={() => setExpandedJob(null)}
          onAddMissingSkill={handleAddMissingSkill}
          onTailorInQuickCraft={handleTailorInQuickCraft}
          onOpenInKarman={handleOpenInKarman}
        />
      )}
    </div>
  )
}

export default SandhaanWorkspace