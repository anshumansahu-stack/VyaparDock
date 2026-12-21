// ---------------------------------------------------------------------------
// Phase 3B — Sandhaan Section A: "Skills That I Have" pill engine.
//
// • Vault skills (GET /api/sandhaan/profile-skills — aggregated technicalSkills
//   + hidden per-entry skillBags) render as QuickCraft-style tap-to-toggle
//   pills: tapping dims/removes a skill from the ACTIVE search filter (the
//   Vault itself is never modified); tapping again restores it.
// • First 10 pills + a "+ N more... / Show less" overflow toggle.
// • "Search skills to add..." autocomplete over GET /api/skills/library with
//   a "+ Add <Typed Skill>" escape hatch; custom tags pass through BOTH the
//   server /api/skills/normalize AND the client-side tagUtils pipeline
//   (sanitizeSkillTagList + capitalizeTag + canonicalTags.json) — the
//   zero-hallucination invariant.
// • The "Only show jobs matching my skills (80%+ match)" high-fit switch.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import { capitalizeTag, sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils'
import { fetchSkillLibrary, normalizeSkillTags } from './sandhaanApi'

const VISIBLE_PILL_LIMIT = 10

const SkillPanel = ({
  profileSkills,
  customSkills,
  disabledSkills,
  onToggleSkill,
  onAddCustomTags,
  minMatch80,
  onToggleMinMatch,
  guestMode,
}) => {
  const [skillQuery, setSkillQuery] = useState('')
  const [libraryResults, setLibraryResults] = useState([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [showAllPills, setShowAllPills] = useState(false)
  const [addingCustom, setAddingCustom] = useState(false)

  const disabledSet = useMemo(
    () => new Set(disabledSkills.map((skill) => skill.toLowerCase())),
    [disabledSkills]
  )
  const allPills = useMemo(() => {
    const seen = new Set()
    const merged = []
    for (const tag of [...profileSkills, ...customSkills]) {
      const key = String(tag).toLowerCase()
      if (tag && !seen.has(key)) {
        seen.add(key)
        merged.push(tag)
      }
    }
    return merged
  }, [profileSkills, customSkills])

  const customSet = useMemo(
    () => new Set(customSkills.map((skill) => skill.toLowerCase())),
    [customSkills]
  )

  // Debounced master-library autocomplete — the effect ONLY schedules the
  // timer (external-system synchronization); every setState happens inside
  // the async callback or an event handler, never synchronously in the body.
  useEffect(() => {
    const typed = skillQuery.trim()
    if (!typed) return undefined
    const timer = setTimeout(async () => {
      try {
        const results = await fetchSkillLibrary(typed)
        setLibraryResults(results)
        setDropdownOpen(true)
      } catch {
        setLibraryResults([])
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [skillQuery])

  // Typing/clearing the query is event-driven: an empty input resets the
  // dropdown immediately (no stale results linger).
  const handleSkillQueryChange = (event) => {
    const value = event.target.value
    setSkillQuery(value)
    if (!value.trim()) {
      setLibraryResults([])
      setDropdownOpen(false)
    }
  }

  // True when the typed skill is NOT already in the library results
  // (case-insensitive exact match) → offer the custom "+ Add" option.
  const typedNotInLibrary = useMemo(() => {
    const typed = skillQuery.trim().toLowerCase()
    if (!typed) return false
    return !libraryResults.some((tag) => tag.toLowerCase() === typed)
  }, [skillQuery, libraryResults])

  // Custom-skill add: server normalize FIRST, then the client-side canonical
  // pipeline as the hard guarantee (works even if the endpoint is unreachable).
  const handleAddCustom = async (rawTag) => {
    const typed = String(rawTag || '').trim()
    if (!typed || addingCustom) return
    setAddingCustom(true)
    try {
      let serverTags = []
      try {
        serverTags = await normalizeSkillTags([typed])
      } catch {
        serverTags = []
      }
      const sanitized = sanitizeSkillTagList(serverTags.length ? serverTags : [typed])
      if (!sanitized.length) {
        toast.warning(
          `"${typed}" is not a valid skill tag — letters, numbers and + # . / - only (max 25 chars).`
        )
        return
      }
      const finalTags = sanitized.map(capitalizeTag)
      onAddCustomTags(finalTags)
      setSkillQuery('')
      setLibraryResults([])
      setDropdownOpen(false)
      toast.success(`${finalTags.join(', ')} added to your active skills`)
    } finally {
      setAddingCustom(false)
    }
  }

  const visiblePills = showAllPills ? allPills : allPills.slice(0, VISIBLE_PILL_LIMIT)
  const overflowCount = allPills.length - VISIBLE_PILL_LIMIT

  return (
    <div className='rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-lg text-white'>Skills That I Have</h2>
        <span className='rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-200'>
          {allPills.length} skill{allPills.length === 1 ? '' : 's'}
        </span>
      </div>
      <p className='mt-1 font-[Sedgwick_Ave] text-xs text-white/50'>
        {guestMode
          ? 'Guest mode — add skills below; they power your match scores for this session only.'
          : 'Pulled from your Vault skill bags. Tap a pill to temporarily exclude it from matching (your Vault is never modified).'}
      </p>

      {/* Tap-to-toggle skill pills (first 10 + overflow) */}
      <div className='mt-4 flex flex-wrap gap-2'>
        {visiblePills.length === 0 && (
          <p className='font-[Sedgwick_Ave] text-xs text-white/40'>
            No skills yet — search the library below to add your first skill.
          </p>
        )}
        {visiblePills.map((skill) => {
          const isActive = !disabledSet.has(String(skill).toLowerCase())
          const isCustom = customSet.has(String(skill).toLowerCase())
          return (
            <button
              key={skill}
              type='button'
              onClick={() => onToggleSkill(skill)}
              title={isActive ? 'Tap to exclude from matching' : 'Tap to restore to matching'}
              className={[
                'rounded-full border px-3 py-1 text-xs transition-all',
                isActive
                  ? isCustom
                    ? 'border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                    : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-white/10 bg-white/5 text-white/40 line-through opacity-60 hover:opacity-90',
              ].join(' ')}
            >
              {skill}
              {isCustom && isActive && <span className='ml-1 text-[9px] text-sky-300'>✦custom</span>}
            </button>
          )
        })}
        {overflowCount > 0 && (
          <button
            type='button'
            onClick={() => setShowAllPills((prev) => !prev)}
            className='rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/60 hover:bg-white/10 hover:text-white'
          >
            {showAllPills ? 'Show less' : `+ ${overflowCount} more...`}
          </button>
        )}
      </div>

      {/* Master skill library search + custom add */}
      <div className='relative mt-5'>
        <input
          type='text'
          value={skillQuery}
          onChange={handleSkillQueryChange}
          onFocus={() => setDropdownOpen(libraryResults.length > 0)}
          placeholder='Search skills to add...'
          className='w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/35 outline-none focus:border-emerald-400/60'
        />
        {dropdownOpen && skillQuery.trim() && (
          <div className='absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-white/10 bg-[#16282f] py-1 shadow-2xl no-scrollbar'>
            {libraryResults.map((tag) => (
              <button
                key={tag}
                type='button'
                onClick={() => handleAddCustom(tag)}
                className='block w-full px-4 py-2 text-left text-xs text-white/80 hover:bg-emerald-500/15 hover:text-emerald-200'
              >
                {tag}
              </button>
            ))}
            {typedNotInLibrary && (
              <button
                type='button'
                onClick={() => handleAddCustom(skillQuery)}
                className='block w-full border-t border-white/10 px-4 py-2 text-left text-xs text-sky-300 hover:bg-sky-500/15'
              >
                + Add &quot;{skillQuery.trim()}&quot;
              </button>
            )}
          </div>
        )}
      </div>

      {/* High-fit toggle */}
      <label className='mt-4 flex cursor-pointer select-none items-center gap-2'>
        <input
          type='checkbox'
          checked={minMatch80}
          onChange={onToggleMinMatch}
          className='h-4 w-4 accent-emerald-400'
        />
        <span className='font-[Sedgwick_Ave] text-xs text-white/70'>
          Only show jobs matching my skills (80%+ match)
        </span>
      </label>
    </div>
  )
}

export default SkillPanel