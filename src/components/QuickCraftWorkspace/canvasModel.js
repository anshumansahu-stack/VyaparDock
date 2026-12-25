// Subphase 2D — QuickCraft canvas model: section config (hard caps/mins),
// palette-bubble derivation from the Master Vault, gate/cap helpers and the
// canonical create_resume assembler. Everything here is PURE (no React), so
// the workspace components stay lean and the model is trivially reviewable.

// The 7 data sections in canonical canvas order with their hard caps/mins —
// the v1 create_resume invariants: personalDetails 1/1 (the mandatory gate);
// every other section min 1 / max per the QuickCraft spec.
export const QUICK_CRAFT_SECTIONS = [
  { key: 'personalDetails', title: 'Personal Details', min: 1, max: 1 },
  { key: 'education', title: 'Education', min: 1, max: 3 },
  { key: 'experiences', title: 'Professional Experience', min: 1, max: 3 },
  { key: 'projects', title: 'Projects', min: 1, max: 3 },
  { key: 'technicalSkills', title: 'Technical Skills', min: 1, max: 5 },
  { key: 'responsibilities', title: 'Positions of Responsibility', min: 1, max: 5 },
  { key: 'achievements', title: 'Achievements & Certifications', min: 1, max: 5 },
]

// The 8th palette slot — the single template-aware photo / college logo.
export const IMAGE_SECTION_KEY = 'image'

// The vault's personalDetails is a scalar object → ONE deterministic bubble
// carrying this sentinel id (mirrors the backend's PERSONAL_DETAILS_SENTINEL_ID).
export const PERSONAL_DETAILS_SENTINEL_ID = 'personalDetails'

// The 3 v1 templates (mirror CreateResume.jsx RESUME_TEMPLATE_IDS). 'classic'
// is the CENTER-aligned header → no image slot there (Subphase 2D rule).
export const QUICK_CRAFT_TEMPLATES = [
  { id: 'classic', label: 'Classic Serif', imageSlot: false },
  { id: 'modern', label: 'Modern Teal', imageSlot: true },
  { id: 'minimal', label: 'Executive Minimal', imageSlot: true },
]

export const templateAllowsImage = (templateId) =>
  QUICK_CRAFT_TEMPLATES.find((t) => t.id === templateId)?.imageSlot !== false

// The 8 distinct palette section gradients (unified bubble typography).
export const SECTION_BUBBLE_STYLES = {
  personalDetails: 'from-indigo-500/25 to-blue-500/10 border-indigo-400/40',
  education: 'from-sky-500/25 to-cyan-500/10 border-sky-400/40',
  experiences: 'from-emerald-500/25 to-green-500/10 border-emerald-400/40',
  projects: 'from-violet-500/25 to-purple-500/10 border-violet-400/40',
  technicalSkills: 'from-amber-500/25 to-yellow-500/10 border-amber-400/40',
  responsibilities: 'from-rose-500/25 to-pink-500/10 border-rose-400/40',
  achievements: 'from-teal-500/25 to-cyan-500/10 border-teal-400/40',
  image: 'from-fuchsia-500/25 to-pink-500/10 border-fuchsia-400/40',
}

// The 8 FORM_STEPS the PagePreview section components expect in their
// DataContext (currentIndex -1 + real data ⇒ data-driven rendering, no step
// gating) — identical to the builder's FORM_STEPS.
export const PREVIEW_FORM_STEPS = [
  'personal_details',
  'education',
  'professional_experience',
  'projects',
  'technical_skills',
  'positions_of_responsibility',
  'achievements_and_certifications',
  'view_form',
]

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const firstLine = (value) => text(value).split('\n')[0].trim()

// Build the palette bubble for one vault entry. `id` is the vault_id (or the
// personalDetails sentinel); placed-state/caps are enforced by the workspace.
export const buildBubble = (sectionKey, item) => {
  if (!item || typeof item !== 'object') return null
  switch (sectionKey) {
    case 'personalDetails': {
      const name = [text(item.firstname), text(item.lastname)].filter(Boolean).join(' ')
      const role = [text(item.currRole), text(item.currOrg)].filter(Boolean).join(' · ')
      return {
        id: PERSONAL_DETAILS_SENTINEL_ID,
        section: sectionKey,
        title: name || 'Your Personal Details',
        subtitle: role || 'Header · contact · links',
      }
    }
    case 'education':
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.organisation) || 'Education entry',
        subtitle: [text(item.degree), text(item.studyboard)].filter(Boolean).join(' · '),
      }
    case 'experiences':
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.jobtitle) || 'Experience entry',
        subtitle: text(item.employer),
      }
    case 'projects':
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.projecttitle) || 'Project entry',
        subtitle: firstLine(item.projectdescription),
      }
    case 'technicalSkills': {
      const skills = Array.isArray(item.skillList)
        ? item.skillList.slice(0, 5).map(text).filter(Boolean).join(', ')
        : ''
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.category) || 'Skill category',
        subtitle: skills,
      }
    }
    case 'responsibilities':
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.position) || 'Responsibility entry',
        subtitle: text(item.organisation),
      }
    case 'achievements':
      return {
        id: text(item.vault_id),
        section: sectionKey,
        title: text(item.achtitle) || 'Achievement entry',
        subtitle: firstLine(item.achdesc),
      }
    default:
      return null
  }
}

// Every palette bubble of a master_vault document: { bubblesBySection, allById }.
export const buildVaultBubbles = (vault) => {
  const bubblesBySection = {}
  const allById = {}
  for (const section of QUICK_CRAFT_SECTIONS) {
    const list = []
    if (section.key === 'personalDetails') {
      const personal = vault?.personalDetails
      const hasContent =
        personal && typeof personal === 'object' &&
        Object.values(personal).some((value) => text(value) !== '')
      if (hasContent) {
        const bubble = buildBubble('personalDetails', personal)
        if (bubble) {
          list.push(bubble)
          allById[bubble.id] = bubble
        }
      }
    } else {
      for (const item of vault?.[section.key] || []) {
        const bubble = buildBubble(section.key, item)
        if (bubble?.id) {
          // Purification — fuzzy match key for draft -> canvas rebuilds
          // (Vault "Load into QuickCraft" / editor "← Back to QuickCraft").
          bubble.matchKey = entryMatchKey(section.key, item)
          list.push(bubble)
          allById[bubble.id] = bubble
        }
      }
    }
    bubblesBySection[section.key] = list
  }
  return { bubblesBySection, allById }
}

export const emptyCanvas = () => ({
  personalDetails: [],
  education: [],
  experiences: [],
  projects: [],
  technicalSkills: [],
  responsibilities: [],
  achievements: [],
  image: null,
})

export const placedIdCount = (canvas, sectionKey) => (canvas?.[sectionKey] || []).length

// Flat list of placed ids (canvas order) — the backend `currentCanvasIds`.
export const currentCanvasIds = (canvas) => {
  const ids = []
  for (const section of QUICK_CRAFT_SECTIONS) {
    ids.push(...(canvas?.[section.key] || []))
  }
  return ids
}

// Locate a vault entry by id (sentinel → the personalDetails object).
export const findVaultItem = (vault, id) => {
  if (id === PERSONAL_DETAILS_SENTINEL_ID) return vault?.personalDetails || null
  for (const section of QUICK_CRAFT_SECTIONS) {
    if (section.key === 'personalDetails') continue
    const found = (vault?.[section.key] || []).find((item) => item?.vault_id === id)
    if (found) return found
  }
  return null
}

// Vault-section key → canonical create_resume draft key (technicalSkills →
// technicalskills, achievements → achievementsandcertifications; the rest 1:1).
const DRAFT_SECTION_KEYS = {
  education: 'education',
  experiences: 'experiences',
  projects: 'projects',
  technicalSkills: 'technicalskills',
  responsibilities: 'responsibilities',
  achievements: 'achievementsandcertifications',
}

// Strip vault/QuickCraft-only extension keys so the handoff draft is 100%
// canonical create_resume JSON (the builder never sees vault_id etc.).
// Explicit deletes instead of rest-destructuring omission — the unused
// bindings would trip no-unused-vars.
export const stripEntryExtensions = (item) => {
  const rest = { ...item }
  delete rest.vault_id
  delete rest.projectType
  delete rest.proofUrl
  delete rest.sourceNotes
  delete rest._uid
  return rest
}

// Phase 1 — the 14-key personal schema (organisationalEmail added after the
// primary email); assembleDraft copies every key verbatim from the vault's
// personalDetails (or the manual-edit personal overlay).
const PERSONAL_KEYS = [
  'firstname', 'lastname', 'currRole', 'currOrg', 'phone', 'altphone',
  'email', 'organisationalEmail', 'github', 'linkedin', 'city', 'state',
  'country', 'postalcode',
]

// Assemble the canonical 19-key create_resume draft from canvas + vault.
// The optional single image rides at the ROOT of the draft (the personal
// details section) and only on the two left-aligned templates.
//
// Purification — optional `overlays` ({ edits, added, personal }) carry the
// manual editor edits that survive a QuickCraft <-> Editor round trip:
//   • edits[sectionKey][vaultId] REPLACES a placed vault entry's content
//     (the bubble stays active — the entry is the same resume item, edited);
//   • added[sectionKey] APPENDS entries created in the editor (never vault-
//     backed — they ride the draft as-is);
//   • personal OVERRIDES the 14 scalar personal keys.
// overlays=null (every pre-Purification caller) keeps the exact legacy
// behavior — the canonical create_resume contract is untouched.
export const assembleDraft = (canvas, vault, templateId, overlays = null) => {
  const personal =
    overlays?.personal && typeof overlays.personal === 'object'
      ? overlays.personal
      : vault?.personalDetails && typeof vault.personalDetails === 'object'
        ? vault.personalDetails
        : {}
  const draft = {}
  for (const key of PERSONAL_KEYS) draft[key] = text(personal[key])
  if (canvas?.image && templateAllowsImage(templateId)) draft.imageUrl = canvas.image
  for (const section of QUICK_CRAFT_SECTIONS) {
    if (section.key === 'personalDetails') continue
    const items = []
    for (const id of canvas?.[section.key] || []) {
      const entry = findVaultItem(vault, id)
      if (!entry) continue
      const override = overlays?.edits?.[section.key]?.[id]
      items.push(stripEntryExtensions(override || entry))
    }
    for (const extra of overlays?.added?.[section.key] || []) {
      items.push(stripEntryExtensions(extra))
    }
    draft[DRAFT_SECTION_KEYS[section.key]] = items
  }
  return draft
}

// Section minimums not yet met on the canvas (the handoff gate).
export const missingMinimumSections = (canvas) =>
  QUICK_CRAFT_SECTIONS
    .filter((section) => placedIdCount(canvas, section.key) < section.min)
    .map((section) => section.title)

// ---------------------------------------------------------------------------
// Purification — canonical draft -> canvas rebuild (two-way QuickCraft sync).
//
// The canvas stays 100% vault-id-based; a create_resume draft is mapped back
// onto it two ways:
//   1. EXACT positional ids from a previous-session canvas (the editor's
//      "← Back to QuickCraft" return handoff — placement + section order
//      restore 1:1);
//   2. fuzzy key-field matching against the vault bubbles (Vault Resume
//      Storage "Load into QuickCraft" — no canvas history available).
// Draft entries that DIFFER from their matched vault entry (manual editor
// edits, refined bullets) ride as overlays instead of touching the vault:
// `edits` replaces a placed entry's content (its bubble stays ACTIVE),
// `added` appends editor-created entries, `personal` overrides the scalars.
// Manual edits therefore survive every QuickCraft <-> Editor round trip.
// ---------------------------------------------------------------------------

const SECTION_MATCH_KEYS = {
  education: ['organisation', 'degree'],
  experiences: ['jobtitle', 'employer'],
  projects: ['projecttitle'],
  technicalSkills: ['category'],
  responsibilities: ['position', 'organisation'],
  achievements: ['achtitle'],
}

const SECTION_CONTENT_KEYS = {
  education: ['organisation', 'startDate', 'endDate', 'degree', 'studyboard', 'cgpa', 'isCurrent', 'edudescription'],
  experiences: ['jobtitle', 'startDate', 'jobstate', 'employer', 'endDate', 'jobcity', 'jobdescription', 'isCurrent'],
  projects: ['projecttitle', 'startDate', 'endDate', 'projectdescription', 'skillstack', 'isCurrent'],
  technicalSkills: ['category', 'skillList'],
  responsibilities: ['position', 'startDate', 'organisation', 'endDate', 'posdescription', 'isCurrent'],
  achievements: ['achtitle', 'achdesc'],
}

// Fuzzy match key: the section's identity fields, lowercased (an edited
// entry virtually always keeps its title/org fields, so edits still re-bind
// to the same vault bubble).
export const entryMatchKey = (sectionKey, item) =>
  (SECTION_MATCH_KEYS[sectionKey] || [])
    .map((key) => text(item?.[key]).toLowerCase())
    .join('\u00a7')

const normValue = (value) => {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).join('|')
  if (value === undefined || value === null) return ''
  if (typeof value === 'boolean') return value
  return String(value).trim()
}

// Content fingerprint ignoring review/volatile keys (aiStatus etc.) — equal
// fingerprints mean the draft entry IS the vault entry (no manual edit).
export const entryContentFingerprint = (sectionKey, item) =>
  JSON.stringify((SECTION_CONTENT_KEYS[sectionKey] || []).map((key) => normValue(item?.[key])))

// Human title of an overlay/placed entry (tray chips for non-bubble entries).
export const entryDisplayTitle = (sectionKey, item) => {
  const title = (SECTION_MATCH_KEYS[sectionKey] || [])
    .map((key) => text(item?.[key]))
    .filter(Boolean)
    .join(' · ')
  return title || 'Entry'
}

const samePersonalDetails = (vaultPersonal, draftPersonal) =>
  PERSONAL_KEYS.every(
    (key) => normValue(vaultPersonal?.[key]) === normValue(draftPersonal?.[key])
  )

export const emptyOverlays = () => ({ edits: {}, added: {}, personal: null })
// Rebuild { canvas, overlays } from a canonical draft (+ optional previous-
// session canvas id map). Caps are enforced (over-cap entries ride as
// overlays); unmatched entries never fabricate bubbles — they simply ride
// the draft through the overlay channel.
export const rebuildCanvasFromDraft = (vault, draft, handoffCanvas = null) => {
  const { bubblesBySection } = buildVaultBubbles(vault)
  const canvas = emptyCanvas()
  const overlays = emptyOverlays()
  const source = draft && typeof draft === 'object' ? draft : {}

  // Personal details — the sentinel bubble is placed when the vault has one
  // and the draft carries any personal content; edited personal fields ride
  // as a `personal` overlay (the vault object is never mutated).
  const personalBubble = bubblesBySection.personalDetails?.[0]
  const draftHasPersonal = PERSONAL_KEYS.some((key) => text(source[key]) !== '')
  const vaultPersonal =
    vault?.personalDetails && typeof vault.personalDetails === 'object'
      ? vault.personalDetails
      : null
  if (draftHasPersonal) {
    if (personalBubble) canvas.personalDetails = [PERSONAL_DETAILS_SENTINEL_ID]
    if (vaultPersonal && !samePersonalDetails(vaultPersonal, source)) {
      const personal = {}
      for (const key of PERSONAL_KEYS) personal[key] = text(source[key])
      overlays.personal = personal
    }
  }

  for (const section of QUICK_CRAFT_SECTIONS) {
    if (section.key === 'personalDetails') continue
    const draftKey = DRAFT_SECTION_KEYS[section.key]
    const draftEntries = Array.isArray(source[draftKey]) ? source[draftKey] : []
    const bubbles = bubblesBySection[section.key] || []
    const bubbleIds = new Set(bubbles.map((bubble) => bubble.id))
    const sourceIds = Array.isArray(handoffCanvas?.[section.key])
      ? handoffCanvas[section.key]
      : []
    const usedIds = new Set()
    const placed = []
    const addedList = []
    draftEntries.forEach((draftEntry, draftIndex) => {
      if (!draftEntry || typeof draftEntry !== 'object') return
      if (placed.length >= section.max) {
        addedList.push(draftEntry) // over-cap entries never touch the canvas
        return
      }
      let id
      const positionalId = sourceIds[draftIndex]
      if (positionalId && bubbleIds.has(positionalId) && !usedIds.has(positionalId)) {
        // EXACT entry-ID match (the editor-return handoff carries the
        // previous-session canvas id map — placement restores 1:1).
        id = positionalId
      } else {
        // Purification — normalized-content matching (Task 2): (1) the
        // section's identity key fields; (2) a full normalized-content
        // fingerprint fallback for entries whose identity fields were edited
        // but whose content still matches a vault entry exactly; (3) entries
        // with no identity fields NEVER fuzzy-match (avoids false bubbles).
        const matchKey = entryMatchKey(section.key, draftEntry)
        let match = matchKey
          ? bubbles.find(
              (bubble) => !usedIds.has(bubble.id) && bubble.matchKey === matchKey
            )
          : null
        if (!match) {
          const draftFingerprint = entryContentFingerprint(section.key, draftEntry)
          match = bubbles.find((bubble) => {
            if (usedIds.has(bubble.id)) return false
            const candidate = findVaultItem(vault, bubble.id)
            return (
              candidate != null &&
              entryContentFingerprint(section.key, candidate) === draftFingerprint
            )
          })
        }
        id = match ? match.id : null
      }
      if (!id) {
        addedList.push(draftEntry)
        return
      }
      usedIds.add(id)
      placed.push(id)
      // Manual-edit detection: the draft entry differs from the live vault
      // entry -> keep the edited content as an overlay (bubble stays active).
      const vaultEntry = findVaultItem(vault, id)
      if (
        vaultEntry &&
        entryContentFingerprint(section.key, vaultEntry) !==
          entryContentFingerprint(section.key, draftEntry)
      ) {
        if (!overlays.edits[section.key]) overlays.edits[section.key] = {}
        overlays.edits[section.key][id] = draftEntry
      }
    })
    canvas[section.key] = placed
    if (addedList.length) overlays.added[section.key] = addedList
  }
  return { canvas, overlays }
}

// ---------------------------------------------------------------------------
// Purification — atomic resume units store a `sectionOrder`: the ordered
// canonical create_resume section keys the payload actually carries (personal
// details first when populated). Derived deterministically from the draft —
// never fabricated — so the unit's own schema documents its layout.
// ---------------------------------------------------------------------------
const DRAFT_SECTION_ORDER_KEYS = [
  'education',
  'experiences',
  'projects',
  'technicalskills',
  'responsibilities',
  'achievementsandcertifications',
]

export const deriveSectionOrder = (draft) => {
  const data = draft && typeof draft === 'object' ? draft : {}
  const order = []
  if (PERSONAL_KEYS.some((key) => text(data[key]) !== '')) order.push('personalDetails')
  for (const key of DRAFT_SECTION_ORDER_KEYS) {
    const items = data[key]
    if (Array.isArray(items) && items.length > 0) order.push(key)
  }
  return order
}