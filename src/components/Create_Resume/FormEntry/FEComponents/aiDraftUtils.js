// ---------------------------------------------------------------------------
// AI draft utilities shared by CreateResume.jsx (pre-render hydration) and
// AICopilotBar.jsx (iterative refinement + approval gate).
//
// The backend's POST /generate-resume-draft returns a `draft` object that is
// *supposed* to match the react-hook-form schema used by CreateResume, but we
// normalize defensively so the form never hydrates with nulls, missing
// arrays, or undefined skillList (TechnicalSkills reads .skillList.length
// without a guard, so skillList must always be an array).
// ---------------------------------------------------------------------------

// Explicit .js extension keeps this module valid plain-ESM (Node-testable)
// while remaining fully compatible with the Vite resolver.
import { sanitizeSkillTagList } from '../../utils/tagUtils.js'
// Phase 1 — strict ISO date contract: every hydrated startDate/endDate is
// normalized to YYYY-MM-DD (or "Present") so the native <input type="date">
// inputs and PagePreview never desync on legacy strings ("Sep 2024", ...).
import { toIsoDateInput } from '../../utils/dateUtils.js'

// Explicit review statuses enforced on every Garud AI generated entry. The
// builder blocks final submission & PDF export while ANY entry is still
// 'pending' — the user must ✓ Accept or ✕ Reject each one (see the Garud
// popover review section in AICopilotBar.jsx and the gates in Stepper.jsx /
// CreateResume.downloadResume).
export const AI_ENTRY_STATUSES = ['pending', 'accepted', 'rejected']

// Sections whose array entries carry an `aiStatus` review flag.
export const GARUD_REVIEW_SECTIONS = [
  {
    key: 'education',
    label: 'Education',
    titleOf: (item) => item.organisation || item.degree || 'Education entry',
  },
  {
    key: 'experiences',
    label: 'Professional Experience',
    titleOf: (item) => item.jobtitle || item.employer || 'Experience entry',
  },
  {
    key: 'projects',
    label: 'Projects',
    titleOf: (item) => item.projecttitle || 'Project entry',
  },
  {
    key: 'responsibilities',
    label: 'Positions of Responsibility',
    titleOf: (item) => item.position || item.organisation || 'Responsibility entry',
  },
  {
    key: 'achievementsandcertifications',
    label: 'Achievements & Certifications',
    titleOf: (item) => item.achtitle || 'Achievement entry',
  },
]

// Local-date ISO string (YYYY-MM-DD) used for Garud default dates.
export const todayISO = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}

// The 14 scalar (string) root keys of the resume form (Phase 1 added the
// OPTIONAL organisationalEmail directly after the primary email).
export const RESUME_STRING_KEYS = [
  'firstname',
  'lastname',
  'currRole',
  'currOrg',
  'phone',
  'altphone',
  'email',
  'organisationalEmail',
  'github',
  'linkedin',
  'city',
  'state',
  'country',
  'postalcode',
]

const asString = (value) => {
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return ''
  return String(value)
}

const asBool = (value) => value === true

const asArray = (value) => (Array.isArray(value) ? value : [])

// Accepts a real array or a comma-separated string; always returns a clean
// string array (used for skillstack / skillList).
const asStringArray = (value) => {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string' && item.trim() !== '')
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item !== '')
  }
  return []
}

// Garud default-date rule: when the AI returns a null/empty date, a sensible
// default is auto-filled — the current date for a missing start (or single)
// date, or the literal "Present" when the entry is marked current.
// Phase 1 — every value is FIRST normalized to strict ISO YYYY-MM-DD (legacy
// "Sep 2024" / "2025-05" / "2023" strings become input-ready dates; invalid
// non-empty values blank out and fall through to the default).
const startDateFor = (item) => toIsoDateInput(asString(item.startDate)) || todayISO()

// endDate is the literal string "Present" when the isCurrent checkbox is on;
// a missing end date otherwise defaults to the current date.
const endDateFor = (item) => {
  if (asBool(item.isCurrent)) return 'Present'
  return toIsoDateInput(asString(item.endDate)) || todayISO()
}

// Resolves the explicit review status of a Garud generated entry: the status
// carried by the raw draft item wins, then the matching entry of the previous
// live form values (so refinements/undos never reset reviewed entries), and
// brand-new entries always start 'pending'.
const aiStatusFor = (item, previousItem) => {
  const fromRaw = typeof item?.aiStatus === 'string' ? item.aiStatus.toLowerCase() : ''
  if (AI_ENTRY_STATUSES.includes(fromRaw)) return fromRaw
  const fromPrev =
    typeof previousItem?.aiStatus === 'string' ? previousItem.aiStatus.toLowerCase() : ''
  if (AI_ENTRY_STATUSES.includes(fromPrev)) return fromPrev
  return 'pending'
}

// Normalizes a backend AI draft into the exact 20-key form schema:
// 14 string keys + education, experiences, projects, technicalskills,
// responsibilities, achievementsandcertifications (all valid arrays, with
// non-empty skillList arrays guaranteed for technicalskills).
//
// Additionally:
// - every entry of the five review sections carries an explicit `aiStatus`
//   ('pending' | 'accepted' | 'rejected');
// - null/empty dates are auto-filled with defaults (see startDateFor /
//   endDateFor) and every date is normalized to strict ISO YYYY-MM-DD;
// - all skill tags are sanitized against the tag validation regex, split into
//   valid smaller tags when compound/invalid, capitalized and deduplicated.
//
// `previousValues` (optional) is the latest live form state — used to carry
// existing aiStatus review decisions across refinement turns by section+index.
export const normalizeAiDraft = (draft, previousValues = {}) => {
  const src = draft && typeof draft === 'object' ? draft : {}
  const prev = previousValues && typeof previousValues === 'object' ? previousValues : {}
  const prevOf = (key, index) => {
    const list = Array.isArray(prev[key]) ? prev[key] : []
    const item = list[index]
    return item && typeof item === 'object' ? item : {}
  }
  const clean = {}

  RESUME_STRING_KEYS.forEach((key) => {
    clean[key] = asString(src[key])
  })

  clean.education = asArray(src.education).map((item = {}, index) => ({
    organisation: asString(item.organisation),
    startDate: startDateFor(item),
    endDate: endDateFor(item),
    degree: asString(item.degree),
    studyboard: asString(item.studyboard),
    cgpa: asString(item.cgpa),
    isCurrent: asBool(item.isCurrent),
    edudescription: asString(item.edudescription),
    aiStatus: aiStatusFor(item, prevOf('education', index)),
  }))

  clean.experiences = asArray(src.experiences).map((item = {}, index) => ({
    jobtitle: asString(item.jobtitle),
    startDate: startDateFor(item),
    jobstate: asString(item.jobstate),
    employer: asString(item.employer),
    endDate: endDateFor(item),
    jobcity: asString(item.jobcity),
    jobdescription: asString(item.jobdescription),
    isCurrent: asBool(item.isCurrent),
    aiStatus: aiStatusFor(item, prevOf('experiences', index)),
  }))

  clean.projects = asArray(src.projects).map((item = {}, index) => ({
    projecttitle: asString(item.projecttitle),
    startDate: startDateFor(item),
    endDate: endDateFor(item),
    projectdescription: asString(item.projectdescription),
    // Existing invalid/compound tags are split into valid smaller tags,
    // capitalized and deduplicated against the tag validation regex.
    skillstack: sanitizeSkillTagList(asStringArray(item.skillstack)),
    isCurrent: asBool(item.isCurrent),
    aiStatus: aiStatusFor(item, prevOf('projects', index)),
  }))

  clean.technicalskills = asArray(src.technicalskills)
    .map((item = {}) => ({
      category: asString(item.category),
      skillList: sanitizeSkillTagList(asStringArray(item.skillList)),
    }))
    // Guarantee non-empty skillList arrays (crash-safety + validation) and
    // drop any legacy "Suggested Skills [VERIFY]" quarantine category — the
    // backend now returns unverified suggestions separately in
    // suggested_skill_groups, so they must never render on the CV.
    .filter((item) => item.skillList.length > 0)
    .filter((item) => !/verify/i.test(item.category))

  clean.responsibilities = asArray(src.responsibilities).map((item = {}, index) => ({
    position: asString(item.position),
    startDate: startDateFor(item),
    organisation: asString(item.organisation),
    endDate: endDateFor(item),
    posdescription: asString(item.posdescription),
    isCurrent: asBool(item.isCurrent),
    aiStatus: aiStatusFor(item, prevOf('responsibilities', index)),
  }))

  clean.achievementsandcertifications = asArray(src.achievementsandcertifications).map(
    (item = {}, index) => ({
      achtitle: asString(item.achtitle),
      achdesc: asString(item.achdesc),
      aiStatus: aiStatusFor(item, prevOf('achievementsandcertifications', index)),
    })
  )

  return clean
}

// ---------------------------------------------------------------------------
// Garud entry review gate (explicit pending/accepted/rejected statuses)
// ---------------------------------------------------------------------------

// Collects every Garud generated entry that is still 'pending' across the
// five review sections — used by the submission gate (Stepper.handleFinalSubmit),
// the export gate (CreateResume.downloadResume) and the Garud popover review UI.
export const collectPendingGarudEntries = (values) => {
  const data = values && typeof values === 'object' ? values : {}
  const pending = []
  GARUD_REVIEW_SECTIONS.forEach(({ key, label, titleOf }) => {
    const list = Array.isArray(data[key]) ? data[key] : []
    list.forEach((item, index) => {
      if (item && typeof item === 'object' && item.aiStatus === 'pending') {
        pending.push({ section: key, sectionLabel: label, index, title: titleOf(item) || label })
      }
    })
  })
  return pending
}

export const countPendingGarudEntries = (values) => collectPendingGarudEntries(values).length

// Returns a NEW values object where every Garud entry carrying an `aiStatus`
// is marked 'accepted' (used by the explicit "Approve & Finalize" gate).
export const acceptAllGarudEntries = (values) => {
  const data = values && typeof values === 'object' ? values : {}
  const result = { ...data }
  GARUD_REVIEW_SECTIONS.forEach(({ key }) => {
    const list = Array.isArray(data[key]) ? data[key] : []
    result[key] = list.map((item) =>
      item && typeof item === 'object' && AI_ENTRY_STATUSES.includes(item.aiStatus)
        ? { ...item, aiStatus: 'accepted' }
        : item
    )
  })
  return result
}

// Sanitizes + capitalizes every EXISTING skill tag in a live values object
// (project `skillstack` and technicalskills `skillList`) against the tag
// validation regex — splitting invalid/compound tags into valid smaller tags
// and deduplicating. Returns a NEW values object; everything else is passed
// through untouched. Applied on cache hydration and at Approve & Finalize.
export const applyTagSanitization = (values) => {
  const data = values && typeof values === 'object' ? values : {}
  const result = { ...data }
  if (Array.isArray(data.projects)) {
    result.projects = data.projects.map((item) =>
      item && typeof item === 'object'
        ? { ...item, skillstack: sanitizeSkillTagList(asStringArray(item.skillstack)) }
        : item
    )
  }
  if (Array.isArray(data.technicalskills)) {
    result.technicalskills = data.technicalskills.map((item) =>
      item && typeof item === 'object'
        ? { ...item, skillList: sanitizeSkillTagList(asStringArray(item.skillList)) }
        : item
    )
  }
  return result
}

// Recursively strips [VERIFY] / (VERIFY) markers from every string field and
// category title inside the form values. Used by the "Approve & Finalize"
// approval gate before the CV is exported.
export const stripVerifyMarkers = (value) => {
  if (typeof value === 'string') {
    return value
      .replace(/\[\s*VERIFY\s*\]/gi, '')
      .replace(/\(\s*VERIFY\s*\)/gi, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  if (Array.isArray(value)) return value.map(stripVerifyMarkers)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [key, stripVerifyMarkers(val)])
    )
  }
  return value
}

// Recursively counts every [VERIFY] / (VERIFY) marker inside a form value
// node. Used by the Garud FAB pulsing notification dot (AICopilotBar) and
// the compact amber counter pill pinned in FormEntry.
export const countVerifyTokens = (node) => {
  if (node == null) return 0
  if (typeof node === 'string') return (node.match(/\[\s*VERIFY\s*\]|\(\s*VERIFY\s*\)/gi) || []).length
  if (Array.isArray(node)) return node.reduce((acc, n) => acc + countVerifyTokens(n), 0)
  if (typeof node === 'object') return Object.values(node).reduce((acc, n) => acc + countVerifyTokens(n), 0)
  return 0
}

// ---------------------------------------------------------------------------
// Interactive staging pool for the backend's `suggested_skill_groups`
// (semantically categorized unverified skill suggestions — never on the CV
// until the user explicitly accepts them in the Garud popover). Persisted in
// localStorage under PENDING_SKILLS_STORAGE_KEY so page refreshes never lose
// staged suggestions or reviewed progress.
// ---------------------------------------------------------------------------

export const PENDING_SKILLS_STORAGE_KEY = 'vyapardock_pending_skills'

// One-time consumed handoff flag set by KarmanResultsPage whenever the user
// navigates to /create-resume DIRECTLY from the Karman-o-Meter (both
// "Enhance using Garud" and "Edit Manually in Builder"). CreateResume reads
// AND removes it exactly once per mount in its render-phase karmanEntryRef
// init (before both the RHF default-values resolver and the load-gate
// effect run), so the Path-A entry experience (Garud toast + auto-open
// popover) can never re-trigger on a page refresh or back-navigation.
export const KARMAN_HANDOFF_STORAGE_KEY = 'vyapardock_karman_handoff'

// Subphase 2D — QuickCraft "Proceed to Editor" handoff. QuickCraftWorkspace
// writes the assembled canonical create_resume draft (plus the selected
// template and the optional single image data URL) to
// QUICKCRAFT_RESUME_STORAGE_KEY and sets this ONE-TIME flag; CreateResume
// consumes BOTH exactly once per mount in its render-phase karmanEntryRef
// init, so the builder hydrates the canvas draft directly — the stale
// "Load previous progress?" dialog never fires for the handoff arrival.
export const QUICKCRAFT_HANDOFF_STORAGE_KEY = 'vyapardock_quickcraft_handoff'
export const QUICKCRAFT_RESUME_STORAGE_KEY = 'vyapardock_quickcraft_resume'

// Purification — the TWO-WAY QuickCraft <-> Editor canvas-load channel now
// rides ROUTER STATE directly (navigate('/quick_craft', { state: {
// loadResume } }) — Vault "Load into QuickCraft →" / the editor's
// "← Back to QuickCraft"). The former sessionStorage keys
// (vyapardock_quickcraft_canvas_load[_payload]) are REMOVED: saved-resume
// state must never depend on browser storage (the "browser storage is not
// accessible" failure mode is gone). Payload shape: { draft (canonical
// create_resume JSON), template, image, canvas?, resumeId, title, source }.

// Fallback semantic category matching the backend's _DEFAULT_SKILL_CATEGORY.
const DEFAULT_SKILL_CATEGORY = 'Tools & Platforms'

const groupInto = (groups, byKey, category, skill) => {
  const cleanCategory =
    typeof category === 'string' && category.trim() !== '' ? category.trim() : DEFAULT_SKILL_CATEGORY
  const key = cleanCategory.toLowerCase()
  if (!byKey.has(key)) {
    const group = { category: cleanCategory, skills: [] }
    byKey.set(key, group)
    groups.push(group)
  }
  const bucket = byKey.get(key)
  const cleanSkill = typeof skill === 'string' ? skill.trim() : ''
  if (cleanSkill && !bucket.skills.some((s) => s.toLowerCase() === cleanSkill.toLowerCase())) {
    bucket.skills.push(cleanSkill)
  }
}

// Defensively normalizes a backend `suggested_skill_groups` payload
// ([{ category, skills: [...] }, ...]) into clean groups; empty groups and
// malformed entries are dropped, duplicate categories/skills are collapsed
// case-insensitively while preserving first-seen order.
export const normalizeSuggestedSkillGroups = (raw) => {
  if (!Array.isArray(raw)) return []
  const groups = []
  const byKey = new Map()
  raw.forEach((item) => {
    if (!item || typeof item !== 'object') return
    const rawSkills = Array.isArray(item.skills) ? item.skills : []
    rawSkills.forEach((skill) => groupInto(groups, byKey, item.category, skill))
  })
  return groups.filter((group) => group.skills.length > 0)
}

// Merges several normalized group lists (e.g. the persisted pending pool with
// freshly returned server groups) into one deduplicated staging pool.
export const mergeSuggestedSkillGroups = (...lists) =>
  normalizeSuggestedSkillGroups(lists.flat())

export const loadPendingSkillGroups = () => {
  try {
    const raw = localStorage.getItem(PENDING_SKILLS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? normalizeSuggestedSkillGroups(parsed) : null
  } catch {
    return null
  }
}

export const persistPendingSkillGroups = (groups) => {
  try {
    localStorage.setItem(PENDING_SKILLS_STORAGE_KEY, JSON.stringify(normalizeSuggestedSkillGroups(groups)))
  } catch {
    // storage may be unavailable; ignore
  }
}

// Merges accepted skill strings into a technicalskills array (the exact
// [{ category, skillList }] shape react-hook-form stores): every incoming tag
// runs through sanitizeSkillTagList (Subphase 2E tag audit — accepted skills
// NEVER bypass the canonical sanitizer: compound/invalid strings are split
// into valid smaller tags and every tag lands in canonical casing, e.g.
// "fastAPI" -> "FastAPI"), then case-insensitive dedupe against EVERY existing
// category, appends to the matching category (case-insensitive) or creates a
// clean new category object when absent — zero [VERIFY] text ever touches the
// CV. Returns a NEW array.
export const mergeSkillsIntoTechnicalSkills = (technicalSkills, category, skills) => {
  const base = (Array.isArray(technicalSkills) ? technicalSkills : []).map((item = {}) => ({
    category: typeof item.category === 'string' ? item.category : '',
    skillList: Array.isArray(item.skillList) ? [...item.skillList] : [],
  }))
  const takenLower = new Set(
    base.flatMap((item) => item.skillList.map((skill) => String(skill).trim().toLowerCase()))
  )
  const additions = []
  const incoming = Array.isArray(skills) ? skills : [skills]
  incoming.forEach((raw) => {
    // Subphase 2E tag audit fix: the per-skill ＋ Add / ＋ Add All accept path
    // now routes EVERY incoming tag through sanitizeSkillTagList — compound or
    // invalid strings split into valid smaller tags and canonical casing
    // (canonicalTags.json first, then the first-letter fallback) is applied by
    // the sanitizer itself, so no Garud suggestion can ever bypass it.
    const parts = sanitizeSkillTagList([typeof raw === 'string' ? raw.trim() : ''])
    parts.forEach((skill) => {
      if (!skill || takenLower.has(skill.toLowerCase())) return
      takenLower.add(skill.toLowerCase())
      additions.push(skill)
    })
  })
  if (additions.length === 0) return base
  const targetName =
    typeof category === 'string' && category.trim() !== '' ? category.trim() : DEFAULT_SKILL_CATEGORY
  const target = base.find(
    (item) => item.category.trim().toLowerCase() === targetName.toLowerCase()
  )
  if (target) {
    target.skillList.push(...additions)
  } else {
    base.push({ category: targetName, skillList: additions })
  }
  return base
}
