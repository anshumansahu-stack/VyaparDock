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

const PERSONAL_KEYS = [
  'firstname', 'lastname', 'currRole', 'currOrg', 'phone', 'altphone',
  'email', 'github', 'linkedin', 'city', 'state', 'country', 'postalcode',
]

// Assemble the canonical 19-key create_resume draft from canvas + vault.
// The optional single image rides at the ROOT of the draft (the personal
// details section) and only on the two left-aligned templates.
export const assembleDraft = (canvas, vault, templateId) => {
  const personal =
    vault?.personalDetails && typeof vault.personalDetails === 'object'
      ? vault.personalDetails
      : {}
  const draft = {}
  for (const key of PERSONAL_KEYS) draft[key] = text(personal[key])
  if (canvas?.image && templateAllowsImage(templateId)) draft.imageUrl = canvas.image
  for (const section of QUICK_CRAFT_SECTIONS) {
    if (section.key === 'personalDetails') continue
    const items = canvas?.[section.key] || []
    draft[DRAFT_SECTION_KEYS[section.key]] = items
      .map((id) => findVaultItem(vault, id))
      .filter(Boolean)
      .map(stripEntryExtensions)
  }
  return draft
}

// Section minimums not yet met on the canvas (the handoff gate).
export const missingMinimumSections = (canvas) =>
  QUICK_CRAFT_SECTIONS
    .filter((section) => placedIdCount(canvas, section.key) < section.min)
    .map((section) => section.title)