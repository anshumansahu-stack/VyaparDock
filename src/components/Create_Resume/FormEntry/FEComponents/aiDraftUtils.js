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

// The 13 scalar (string) root keys of the resume form.
export const RESUME_STRING_KEYS = [
  'firstname',
  'lastname',
  'currRole',
  'currOrg',
  'phone',
  'altphone',
  'email',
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

// endDate is the literal string "Present" when the isCurrent checkbox is on.
const endDateFor = (item) => (asBool(item.isCurrent) ? 'Present' : asString(item.endDate))

// Normalizes a backend AI draft into the exact 19-key form schema:
// 13 string keys + education, experiences, projects, technicalskills,
// responsibilities, achievementsandcertifications (all valid arrays, with
// non-empty skillList arrays guaranteed for technicalskills).
export const normalizeAiDraft = (draft) => {
  const src = draft && typeof draft === 'object' ? draft : {}
  const clean = {}

  RESUME_STRING_KEYS.forEach((key) => {
    clean[key] = asString(src[key])
  })

  clean.education = asArray(src.education).map((item = {}) => ({
    organisation: asString(item.organisation),
    startDate: asString(item.startDate),
    endDate: endDateFor(item),
    degree: asString(item.degree),
    studyboard: asString(item.studyboard),
    cgpa: asString(item.cgpa),
    isCurrent: asBool(item.isCurrent),
    edudescription: asString(item.edudescription),
  }))

  clean.experiences = asArray(src.experiences).map((item = {}) => ({
    jobtitle: asString(item.jobtitle),
    startDate: asString(item.startDate),
    jobstate: asString(item.jobstate),
    employer: asString(item.employer),
    endDate: endDateFor(item),
    jobcity: asString(item.jobcity),
    jobdescription: asString(item.jobdescription),
    isCurrent: asBool(item.isCurrent),
  }))

  clean.projects = asArray(src.projects).map((item = {}) => ({
    projecttitle: asString(item.projecttitle),
    startDate: asString(item.startDate),
    endDate: endDateFor(item),
    projectdescription: asString(item.projectdescription),
    skillstack: asStringArray(item.skillstack),
    isCurrent: asBool(item.isCurrent),
  }))

  clean.technicalskills = asArray(src.technicalskills)
    .map((item = {}) => ({
      category: asString(item.category),
      skillList: asStringArray(item.skillList),
    }))
    // Guarantee non-empty skillList arrays (crash-safety + validation) and
    // drop any legacy "Suggested Skills [VERIFY]" quarantine category — the
    // backend now returns unverified suggestions separately in
    // suggested_skill_groups, so they must never render on the CV.
    .filter((item) => item.skillList.length > 0)
    .filter((item) => !/verify/i.test(item.category))

  clean.responsibilities = asArray(src.responsibilities).map((item = {}) => ({
    position: asString(item.position),
    startDate: asString(item.startDate),
    organisation: asString(item.organisation),
    endDate: endDateFor(item),
    posdescription: asString(item.posdescription),
    isCurrent: asBool(item.isCurrent),
  }))

  clean.achievementsandcertifications = asArray(src.achievementsandcertifications).map(
    (item = {}) => ({
      achtitle: asString(item.achtitle),
      achdesc: asString(item.achdesc),
    })
  )

  return clean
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
// [{ category, skillList }] shape react-hook-form stores): case-insensitive
// dedupe against EVERY existing category, appends to the matching category
// (case-insensitive) or creates a clean new category object when absent —
// zero [VERIFY] text ever touches the CV. Returns a NEW array.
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
    const skill = typeof raw === 'string' ? raw.trim() : ''
    if (!skill || takenLower.has(skill.toLowerCase())) return
    takenLower.add(skill.toLowerCase())
    additions.push(skill)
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
