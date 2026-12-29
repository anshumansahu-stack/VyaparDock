// /vault — Master Profile Vault editor (Subphase 2B).
// Seven sections mirroring the exact ATS-friendly create_resume JSON schema:
// Personal Details (the strict 14-key scalar schema — Phase 1 added the
// optional organisationalEmail) + six unlimited-entry
// arrays (Education, Professional Experience, Projects, Technical Skills,
// Positions of Responsibility, Achievements & Certifications). Every save
// runs through PUT /api/vault — the backend canonicalizes (strict
// personalDetails schema, canonical skill-tag casing via the shared
// canonicalTags pipeline, stable vault_id UUIDs) and returns the updated
// completion % + ring band. >= 80% shows the prominent "Profile created
// successfully" badge. Skill tags are edited as comma-separated strings and
// sanitized with the frontend canonical rules (tagUtils.js) before the PUT.

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../Auth/AuthContext'
import { completionColor } from '../Auth/completionColor'
// SESSION-TOKEN — every /api/vault call rides authFetch: credentials
// 'include' + Authorization: Bearer fallback for strict cookie blockers.
import { authFetch } from '../../utils/authToken'
import { sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils'
// Phase 1 — strict ISO date contract + the save-path validation helpers
// (the /vault editor mirrors the builder's DateEntry rules + the backend's
// vault_store.validate_responsibility_dates).
import { ISO_DATE_PATTERN, normalizeEntryDates } from '../Create_Resume/utils/dateUtils'
import Swal from 'sweetalert2'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import {
  VAULT_ARTIFACT_DELETE_ENDPOINT,
  VAULT_CLEAR_ENDPOINT,
  VAULT_JOB_ENDPOINT,
  VAULT_RESUME_ENDPOINT,
} from '../../config'
import {
  clearActiveResume,
  getActiveResume,
  renameActiveResume,
  setActiveResume,
} from './activeResumeStore'
import { VAULT_SEED_STORAGE_FLAG, buildDummyVaultPayload } from './vaultDummySeed'
import { buildAnshumanVaultPayload } from './vaultAnshumanLoader'
import CoverLetterTab from './CoverLetterTab'
import JDStorageTab from './JDStorageTab'
import ProjectIngestPanel from './ProjectIngestPanel'
import ResumeStorageTab from './ResumeStorageTab'
// Phase 3 (Tasks 1/4) — the dedicated Saved Jobs surface (Sandhaan one-click
// job saves → savedJobs bucket; capacity bar + orange Clear Storage).
import SavedJobsTab from './SavedJobsTab'
// Phase 5 (Task 3) — the Saved Jobs 4-stage status selector PATCHes
// /api/vault/jobs/{jobId}/status through the shared Sandhaan API helper.
import { updateJobStatus } from '../Sandhaan/sandhaanApi'
import VaultEnhanceButton from './VaultEnhanceButton'
import OneLineDescriptionBox from '../common/OneLineDescriptionBox'
// Phase 2 (Task 2/3) — the unified floating Garud button + notification
// drawer (notifications-only here): the /vault Garud triggers (Enhance with
// AI, Enhance One-Liner, Smart Ingestion) push their contract warnings +
// fallback notes into its unread inbox instead of blocking yellow toasts.
import FloatingGarudDock from '../common/FloatingGarudDock'
import { useGarudRequestsActive } from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'

// The exact 14-key create_resume personalDetails schema (labels mirror the
// builder's PersonalDetails step). Phase 1 added the OPTIONAL
// organisationalEmail directly after the primary email (strict email regex,
// never required).
const PERSONAL_FIELDS = [
  { key: 'firstname', label: 'First name' },
  { key: 'lastname', label: 'Last name' },
  { key: 'currRole', label: 'Role' },
  { key: 'currOrg', label: 'Organisation' },
  { key: 'phone', label: 'Phone' },
  { key: 'altphone', label: 'Alt. Phone' },
  { key: 'email', label: 'Email' },
  { key: 'organisationalEmail', label: 'Org. Email' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'country', label: 'Country' },
  { key: 'postalcode', label: 'Postal Code' },
  { key: 'github', label: 'Github Link' },
  { key: 'linkedin', label: 'LinkedIn' },
]

// The six unlimited-entry sections — item keys mirror the create_resume
// schema exactly (backend vault_store._SECTION_ITEM_KEYS).
const ENTRY_SECTIONS = [
  {
    key: 'education',
    title: 'Education',
    emptyItem: {
      organisation: '', degree: '', studyboard: '', startDate: '',
      isCurrent: false, endDate: '', cgpa: '', edudescription: '',
    },
    fields: [
      { key: 'organisation', label: 'Organisation' },
      { key: 'degree', label: 'Degree' },
      { key: 'studyboard', label: 'Board' },
      { key: 'startDate', label: 'Start Date', placeholder: 'YYYY-MM-DD' },
      { key: 'isCurrent', label: 'Currently studying here', type: 'checkbox' },
      { key: 'endDate', label: 'End Date', placeholder: 'YYYY-MM-DD or Present' },
      { key: 'cgpa', label: 'CGPA' },
      // FINAL v2 polish — the education Description field was removed from the
      // editor. The canonical `edudescription` key STAYS in the emptyItem
      // shape + the backend vault schema, so the create_resume / quick_craft /
      // karman_o_meter contracts remain 100% backward-compatible (stored
      // values simply round-trip as "" — nothing is dropped on save).
    ],
  },
  {
    key: 'experiences',
    title: 'Professional Experience',
    emptyItem: {
      jobtitle: '', employer: '', jobcity: '', jobstate: '', startDate: '',
      isCurrent: false, endDate: '', jobdescription: '',
    },
    fields: [
      { key: 'jobtitle', label: 'Job Title' },
      { key: 'employer', label: 'Employer' },
      { key: 'jobcity', label: 'City' },
      { key: 'jobstate', label: 'State' },
      { key: 'startDate', label: 'Start Date', placeholder: 'YYYY-MM-DD' },
      { key: 'isCurrent', label: 'Currently working here', type: 'checkbox' },
      { key: 'endDate', label: 'End Date', placeholder: 'YYYY-MM-DD or Present' },
      { key: 'jobdescription', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'projects',
    title: 'Projects',
    emptyItem: {
      projecttitle: '', startDate: '', isCurrent: false, endDate: '',
      projectdescription: '', skillstack: '',
    },
    fields: [
      { key: 'projecttitle', label: 'Project Title' },
      { key: 'startDate', label: 'Start Date', placeholder: 'YYYY-MM-DD' },
      { key: 'isCurrent', label: 'Ongoing', type: 'checkbox' },
      { key: 'endDate', label: 'End Date', placeholder: 'YYYY-MM-DD or Present' },
      { key: 'projectdescription', label: 'Description', type: 'textarea' },
      { key: 'skillstack', label: 'Skill Stack (comma separated, max 5)', type: 'tags' },
    ],
  },
  {
    key: 'technicalSkills',
    title: 'Technical Skills',
    emptyItem: { category: '', skillList: '' },
    fields: [
      { key: 'category', label: 'Category (e.g. Languages, Databases)' },
      { key: 'skillList', label: 'Skills (comma separated — canonical casing applied on save)', type: 'tags' },
    ],
  },
  {
    key: 'responsibilities',
    title: 'Positions of Responsibility',
    emptyItem: {
      position: '', organisation: '', startDate: '', isCurrent: false,
      endDate: '', posdescription: '',
    },
    fields: [
      { key: 'position', label: 'Position' },
      { key: 'organisation', label: 'Organisation' },
      { key: 'startDate', label: 'Start Date', placeholder: 'YYYY-MM-DD' },
      { key: 'isCurrent', label: 'Current', type: 'checkbox' },
      { key: 'endDate', label: 'End Date', placeholder: 'YYYY-MM-DD or Present' },
      { key: 'posdescription', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'achievements',
    title: 'Achievements & Certifications',
    emptyItem: { achtitle: '', achdesc: '' },
    fields: [
      { key: 'achtitle', label: 'Achievement / Certification' },
      { key: 'achdesc', label: 'Description', type: 'textarea' },
    ],
  },
]

// Sections whose entries carry BOTH isCurrent + endDate — the v1
// create_resume invariant (Projects.jsx / Education.jsx / experiences / POR)
// binds them: current ⇒ endDate "Present" (input locked), unchecking resets
// a "Present" endDate back to "" so a real date can be picked.
// (technicalSkills and achievements carry neither field.)
const CURRENT_END_DATE_SECTIONS = new Set([
  'education',
  'experiences',
  'projects',
  'responsibilities',
])

// FINAL v2.1 — per-entry AI enhancement wiring. Professional Experience +
// Projects keep the standalone VaultEnhanceButton bullet organizer ('moderate'
// — 2-3 crisp ATS bullets preserving every fact/number). The POR + AOC
// one-liner sharpener now lives INSIDE the shared OneLineDescriptionBox (the
// crisp single-line input + integrated ✨ Enhance One-Liner + bounded undo —
// the exact /create_resume UX), so ENHANCE_CONFIG shrinks to the two moderate
// sections and ONE_LINER_CONFIG maps the two one-liner sections for the box.
// Both ride POST /api/resume/refine-entry (guardrail-validated, zero
// hallucination — facts/numbers preserved, fabricated metrics stripped).
const ENHANCE_CONFIG = {
  experiences: {
    apiSection: 'experiences',
    fieldKey: 'jobdescription',
    mode: 'moderate',
    label: '✨ Enhance with AI',
    hint: 'Organize the description into crisp ATS bullets — facts & numbers preserved',
  },
  projects: {
    apiSection: 'projects',
    fieldKey: 'projectdescription',
    mode: 'moderate',
    label: '✨ Enhance with AI',
    hint: 'Organize the description into crisp ATS bullets — facts & numbers preserved',
  },
}

const ONE_LINER_CONFIG = {
  responsibilities: {
    apiSection: 'positionsOfResponsibility',
    fieldKey: 'posdescription',
  },
  achievements: {
    apiSection: 'achievements',
    fieldKey: 'achdesc',
  },
}

// Phase 3 — the 5-tab Master Vault hub (URL-synced via ?tab=): Saved Jobs
// joins Resume Storage / Cover Letters / JD Storage as the fourth storage
// surface (Sandhaan one-click job saves).
const VAULT_TABS = [
  { id: 'user-info', label: 'User Info', icon: '👤' },
  { id: 'resumes', label: 'Resume Storage', icon: '📄' },
  { id: 'cover-letters', label: 'Cover Letters', icon: '✉️' },
  { id: 'jds', label: 'JD Storage', icon: '💼' },
  { id: 'jobs', label: 'Saved Jobs', icon: '📌' },
]

// Artifact buckets ride GET /api/vault alongside the 7 core sections; picked
// defensively (missing buckets → empty lists). Phase 3 adds savedJobs.
const pickArtifacts = (vaultValue) => ({
  savedJDs: Array.isArray(vaultValue?.savedJDs) ? vaultValue.savedJDs : [],
  savedResumes: Array.isArray(vaultValue?.savedResumes) ? vaultValue.savedResumes : [],
  savedCoverLetters: Array.isArray(vaultValue?.savedCoverLetters)
    ? vaultValue.savedCoverLetters
    : [],
  savedJobs: Array.isArray(vaultValue?.savedJobs) ? vaultValue.savedJobs : [],
})

// --- Draft conversion -------------------------------------------------------
// Vault items store skill tags as ARRAYS; the editor edits them as one
// comma-separated string and re-sanitizes on save with the frontend canonical
// rules (tagUtils.js — the byte-identical sibling of the backend
// canonicalTags.json pipeline). The backend re-sanitizes EVERY write anyway.
// Phase 1 — every stored startDate/endDate is ALSO normalized to strict ISO
// YYYY-MM-DD ("Present" survives) on the way into the draft (the editor inputs
// then never desync on legacy strings like "Sep 2024") and again on the way
// out for Projects + POR (the backend's strict ISO storage contract).

const emptyPersonalDraft = () =>
  Object.fromEntries(PERSONAL_FIELDS.map((field) => [field.key, '']))

const toDraftItem = (item) => ({
  ...item,
  skillstack: Array.isArray(item.skillstack)
    ? item.skillstack.join(', ')
    : (item.skillstack ?? ''),
  skillList: Array.isArray(item.skillList)
    ? item.skillList.join(', ')
    : (item.skillList ?? ''),
})

const vaultToDraft = (vault) => ({
  personalDetails: { ...emptyPersonalDraft(), ...(vault?.personalDetails || {}) },
  education: (vault?.education || []).map((item) => toDraftItem(normalizeEntryDates(item))),
  experiences: (vault?.experiences || []).map((item) => toDraftItem(normalizeEntryDates(item))),
  projects: (vault?.projects || []).map((item) => toDraftItem(normalizeEntryDates(item))),
  technicalSkills: (vault?.technicalSkills || []).map(toDraftItem),
  responsibilities: (vault?.responsibilities || []).map((item) => toDraftItem(normalizeEntryDates(item))),
  achievements: (vault?.achievements || []).map(toDraftItem),
})

const draftToVault = (draft) => ({
  personalDetails: draft.personalDetails || {},
  education: draft.education || [],
  experiences: draft.experiences || [],
  projects: (draft.projects || []).map((item) => ({
    ...normalizeEntryDates(item),
    skillstack: sanitizeSkillTagList(item.skillstack || '', { maxTags: 5 }),
  })),
  technicalSkills: (draft.technicalSkills || [])
    .map((item) => ({ ...item, skillList: sanitizeSkillTagList(item.skillList || '') }))
    .filter((item) => item.skillList.length > 0),
  responsibilities: (draft.responsibilities || []).map(normalizeEntryDates),
  achievements: draft.achievements || [],
})

// --- Phase 1 — strict save-path validation -----------------------------------
// Mirrors the builder's field rules + the backend contract:
//   • email / organisationalEmail must be strict single-address emails when
//     populated (the optional organisationalEmail regex is byte-identical to
//     the builder's PersonalDetails step);
//   • every CONTENT-CARRYING Positions of Responsibility entry needs a
//     mandatory strict-ISO startDate + endDate (endDate exempt ONLY while
//     isCurrent / "Present") — blank OR malformed values fire inline field
//     errors and BLOCK the save (the backend's
//     vault_store.validate_responsibility_dates answers HTTP 422 for the same
//     violation). Ghost entries (added but untouched) never block — the
//     completion model's ghost rule.
const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

const validateVaultDraft = (draftValue) => {
  const errors = {}
  const personal = draftValue?.personalDetails || {}
  for (const [key, message] of [
    ['email', 'Invalid email format'],
    ['organisationalEmail', 'Invalid organisational email format'],
  ]) {
    const value = String(personal[key] ?? '').trim()
    if (value && !EMAIL_PATTERN.test(value)) errors[`personalDetails.${key}`] = message
  }
  ;(draftValue?.responsibilities || []).forEach((item, index) => {
    const hasContent = ['position', 'organisation', 'posdescription', 'startDate', 'endDate'].some(
      (key) => String(item?.[key] ?? '').trim() !== '',
    )
    if (!hasContent) return // ghost card — never blocks
    const label = String(item?.position ?? '').trim() || `Entry ${index + 1}`
    const start = String(item?.startDate ?? '').trim()
    const end = String(item?.endDate ?? '').trim()
    if (!start) {
      errors[`responsibilities.${index}.startDate`] = `${label}: Start date is required`
    } else if (!ISO_DATE_PATTERN.test(start)) {
      errors[`responsibilities.${index}.startDate`] = `${label}: Use strict YYYY-MM-DD format`
    }
    if (!item?.isCurrent && end !== 'Present') {
      if (!end) {
        errors[`responsibilities.${index}.endDate`] = `${label}: End date is required (or tick Current)`
      } else if (!ISO_DATE_PATTERN.test(end)) {
        errors[`responsibilities.${index}.endDate`] = `${label}: Use YYYY-MM-DD or Present`
      }
    }
  })
  return errors
}

// --- Shared editor primitives -----------------------------------------------

const inputClasses =
  'w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 transition-colors focus:border-indigo-300/60 focus:outline-none'

// `disabled` cleanly locks a field (the v1 invariant locks a current entry's
// endDate to "Present") — dimmed + not-allowed cursor, value preserved and
// still submitted with the entry. Phase 1 — `error` renders the inline
// field-level validation message (rose text + ringed border) under the input.
const FieldControl = ({ field, value, onChange, disabled = false, error = '' }) => {
  if (field.type === 'checkbox') {
    return (
      <label className='flex items-center gap-2 text-xs text-white/70 sm:mt-5'>
        <input
          type='checkbox'
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className='h-4 w-4 rounded border-white/20 bg-white/5 accent-indigo-400'
        />
        {field.label}
      </label>
    )
  }
  if (field.type === 'textarea') {
    return (
      <label className='flex flex-col gap-1 text-xs text-white/60 sm:col-span-2'>
        {field.label}
        <textarea
          rows={3}
          value={value ?? ''}
          placeholder={field.placeholder}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className={`${inputClasses} resize-y ${disabled ? 'cursor-not-allowed text-white/35' : ''} ${error ? 'border-rose-400/70' : ''}`}
        />
        {error && <span className='text-[11px] font-bold text-rose-300'>{error}</span>}
      </label>
    )
  }
  return (
    <label className='flex flex-col gap-1 text-xs text-white/60'>
      {field.label}
      <input
        type='text'
        value={value ?? ''}
        placeholder={field.placeholder}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={`${disabled ? `${inputClasses} cursor-not-allowed text-white/35` : inputClasses} ${error ? 'border-rose-400/70' : ''}`}
      />
      {error && <span className='text-[11px] font-bold text-rose-300'>{error}</span>}
    </label>
  )
}

const SectionShell = ({ title, count, open, onToggle, children }) => (
  <section className='overflow-hidden rounded-3xl border border-white/10 bg-slate-900/70 backdrop-blur-sm'>
    <button
      type='button'
      onClick={onToggle}
      aria-expanded={open}
      className='flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-white/5'
    >
      <span className='flex items-center gap-3'>
        <span className='font-[Poppins] text-base font-bold text-white'>{title}</span>
        <span className='rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/50'>
          {count}
        </span>
      </span>
      <span className='text-white/40' aria-hidden='true'>{open ? '▴' : '▾'}</span>
    </button>
    {open && <div className='border-t border-white/10 px-5 py-4'>{children}</div>}
  </section>
)

const pageClasses =
  'min-h-[calc(100vh-5rem)] w-full bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364]'

const VaultPage = () => {
  // Phase 3 — maxStorageLimit is the per-user artifact slot cap (default 10,
  // hard ceiling 20) served by GET /api/vault; it drives every capacity bar
  // + the tab count badges below.
  const { user, vault, completion, maxStorageLimit, authStatus, updateVault, refreshVault } =
    useAuth()
  const storageLimit = Number.isFinite(Number(maxStorageLimit)) && Number(maxStorageLimit) >= 1
    ? Math.floor(Number(maxStorageLimit))
    : 10
  // Guardrail 1 (FINAL v2.1) — Save Vault stays locked while ANY Garud AI
  // request (project README ingestion / per-entry enhancer) is in flight
  // (shared counter in utils/garudRequests.js).
  const garudAiBusy = useGarudRequestsActive()
  const [draft, setDraft] = useState(() => vaultToDraft(vault))
  const [saving, setSaving] = useState(false)
  const [openSections, setOpenSections] = useState(() => new Set(['personalDetails']))
  // Phase 1 — inline field-level validation errors (keyed
  // 'section.index.fieldKey' / 'personalDetails.fieldKey'), populated by
  // validateVaultDraft on Save and cleared per-field on the next edit.
  const [entryErrors, setEntryErrors] = useState({})

  // Re-seed the draft whenever the stored vault changes (first load, after a
  // save) — render-phase reset pattern (same as the navbar dropdowns; no
  // effect-body setState).
  const [prevVault, setPrevVault] = useState(vault)
  if (prevVault !== vault) {
    setPrevVault(vault)
    setDraft(vaultToDraft(vault))
  }

  // FINAL v2 — 4-tab hub state: ?tab= (URL-synced) + the Create Resume flow
  // gate (mode=create / fromCreateResume router state → the "+ Create Blank
  // Resume" action card on the Resume Storage tab).
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const tabParam = searchParams.get('tab')
  const activeTab = VAULT_TABS.some((tab) => tab.id === tabParam) ? tabParam : 'user-info'
  const showCreateBlank =
    searchParams.get('mode') === 'create' || location.state?.fromCreateResume === true

  // Artifact buckets live in LOCAL state (render-phase resync from the vault,
  // same pattern as the User Info draft) so artifact mutations never clobber
  // unsaved profile edits.
  const [artifacts, setArtifacts] = useState(() => pickArtifacts(vault))
  const [prevArtVault, setPrevArtVault] = useState(vault)
  if (prevArtVault !== vault) {
    setPrevArtVault(vault)
    setArtifacts(pickArtifacts(vault))
  }
  const [deletingId, setDeletingId] = useState(null)
  // Phase 3 (Task 1) — bulk "Clear Storage" in flight (bucket slug or null).
  const [clearingId, setClearingId] = useState(null)
  // Phase 5 (Task 3) — saved-job status PATCH in flight (jobId or null).
  const [jobStatusId, setJobStatusId] = useState(null)

  // FINAL v2.1 — fresh GET /api/vault on the first authenticated render: the
  // Resume Storage badge always reflects SERVER truth (artifact saves from the
  // builder / QuickCraft / Karman already refresh the context through their own
  // save paths; this mount refresh covers everything else — other tabs,
  // transient refresh failures, reloads). One-shot ref latch (StrictMode-proof).
  const mountRefreshRef = useRef(false)
  useEffect(() => {
    if (mountRefreshRef.current || authStatus !== 'authenticated') return
    mountRefreshRef.current = true
    refreshVault?.()
    // Intentionally no cleanup: the latch persists on the fiber.
  }, [authStatus, refreshVault])

  const selectTab = (tabId) => {
    setSearchParams({ tab: tabId }, { replace: true })
  }

  // Phase 3 (Task 1) — every single-item delete rides a COMPACT
  // SweetAlert2 confirmation ("Delete Resume?" / "Delete JD?" / "Delete Job?"
  // / "Delete Cover Letter?") before the destructive call fires.
  const confirmDestructive = async ({ title, html, confirmText }) => {
    const result = await Swal.fire({
      title: `<strong>${title}</strong>`,
      html,
      icon: 'warning',
      color: 'white',
      width: COMPACT_SWAL_WIDTH,
      customClass: COMPACT_SWAL_CLASS,
      showCancelButton: true,
      confirmButtonText: `<b>${confirmText}</b>`,
      cancelButtonText: '<b>Cancel</b>',
      confirmButtonColor: '#e11d48',
    })
    return result.isConfirmed
  }

  // Artifact deletion — DELETE /api/vault/artifacts/{bucket}/{id}; the
  // response populates ONLY the matching bucket key. Phase 3 — confirmed.
  const deleteArtifact = async (bucket, id, listKey) => {
    if (deletingId) return
    const labels = {
      jd: { title: 'Delete JD?', what: 'this saved JD' },
      resume: { title: 'Delete Resume?', what: 'this saved resume' },
      'cover-letter': { title: 'Delete Cover Letter?', what: 'this cover letter' },
    }
    const label = labels[bucket] || { title: 'Delete item?', what: 'this item' }
    const confirmed = await confirmDestructive({
      title: label.title,
      html: `Permanently remove ${label.what} from Vault storage?<br/>Your Master Vault profile and every other saved item are untouched.`,
      confirmText: '🗑 Delete',
    })
    if (!confirmed) return
    setDeletingId(id)
    try {
      const response = await authFetch(VAULT_ARTIFACT_DELETE_ENDPOINT(bucket, id), {
        method: 'DELETE',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Delete failed (HTTP ${response.status})`)
      }
      setArtifacts((prev) => ({
        ...prev,
        [listKey]: Array.isArray(data?.[listKey]) ? data[listKey] : [],
      }))
      toast.info('Removed from Vault storage')
    } catch (error) {
      toast.error(error?.message || 'Could not delete that item.')
    } finally {
      setDeletingId(null)
    }
  }

  // Purification (5A) — robust snapshot resolution for BOTH load actions.
  // The canonical JSON lives under `resumeData` (backend artifact contract);
  // `data` / `draft` are tolerated for legacy shapes. An EMPTY snapshot is
  // refused with an explicit toast instead of silently opening a blank
  // builder (the "saved resume opens an empty editor" diagnosis).
  const resolveResumeSnapshot = (resume) => {
    const candidate = resume?.resumeData || resume?.data || resume?.draft
    return candidate && typeof candidate === 'object' && Object.keys(candidate).length > 0
      ? candidate
      : null
  }

  // Purification (Task 2) — BOTH load actions hydrate DIRECTLY FROM ROUTER
  // STATE: no sessionStorage/localStorage staging, so the "browser storage is
  // not accessible" failure mode is gone entirely. The unit's atomic resumeId
  // + title become the ACTIVE file session (module store), so saving from the
  // target workspace updates the SAME unit in place.
  const buildLoadResumeState = (resume, snapshot) => ({
    draft: snapshot,
    template: resume?.template || 'classic',
    image: snapshot.imageUrl || resume?.profileImage || '',
    resumeId: String(resume?.id || ''),
    title: String(resume?.title || resume?.label || ''),
    source: 'saved-resume',
  })

  // "Load into Editor →" — /edit_resume (Phase 1 rename — the legacy
  // /create_resume redirects here) hydrates from location.state (.loadResume):
  // full canonical JSON + template + image, aiStatus pre-accepted, blank
  // default state overridden.
  const loadResumeIntoEditor = (resume) => {
    const snapshot = resolveResumeSnapshot(resume)
    if (!snapshot) {
      toast.error('This saved resume has no snapshot data — it cannot be loaded into the editor.')
      return
    }
    const loadResume = buildLoadResumeState(resume, snapshot)
    if (loadResume.resumeId) {
      setActiveResume({ resumeId: loadResume.resumeId, title: loadResume.title })
    }
    navigate('/edit_resume', { state: { loadResume } })
  }

  // "Load into QuickCraft →" — QuickCraft rebuilds the canvas from
  // location.state (.loadResume): matching vault bubbles are marked active
  // (exact-id + normalized-content matching), manual edits ride overlays.
  const loadResumeIntoQuickCraft = (resume) => {
    const snapshot = resolveResumeSnapshot(resume)
    if (!snapshot) {
      toast.error('This saved resume has no snapshot data — it cannot be loaded into QuickCraft.')
      return
    }
    const loadResume = buildLoadResumeState(resume, snapshot)
    if (loadResume.resumeId) {
      setActiveResume({ resumeId: loadResume.resumeId, title: loadResume.title })
    }
    navigate('/quick_craft', { state: { loadResume } })
  }

  // Purification — inline RENAME of a saved resume: PATCH the unit's title in
  // place (id/payload/timestamps untouched); the open session (if it IS this
  // file) reflects the new name immediately.
  const renameResume = async (resume, newTitle) => {
    const title = String(newTitle || '').trim()
    const resumeId = String(resume?.id || '')
    if (!title || !resumeId) return
    try {
      const response = await authFetch(VAULT_RESUME_ENDPOINT(resumeId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Rename failed (HTTP ${response.status})`)
      }
      if (getActiveResume()?.resumeId === resumeId) renameActiveResume(title)
      await refreshVault?.()
      toast.success(`Renamed to ${title}`)
    } catch (error) {
      toast.error(error?.message || 'Rename failed.')
    }
  }

  // Purification — DELETE a saved resume THROUGH CONFIRMATION (file
  // semantics): DELETE /api/vault/resumes/{resumeId} removes ONLY that unit
  // (Phase 3 — an atomic MongoDB $pull, siblings structurally untouched);
  // deleting the ACTIVE unit closes its session. Phase 3 (Task 1) — the
  // compact gate is titled exactly "Delete Resume?".
  const requestDeleteResume = async (id) => {
    if (deletingId) return
    const confirmed = await confirmDestructive({
      title: 'Delete Resume?',
      html: 'The file is removed from Vault Resume Storage permanently.<br/>Your Master Vault profile and other saved resumes are untouched.',
      confirmText: '🗑 Delete',
    })
    if (!confirmed) return
    setDeletingId(id)
    try {
      const response = await authFetch(VAULT_RESUME_ENDPOINT(id), {
        method: 'DELETE',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Delete failed (HTTP ${response.status})`)
      }
      setArtifacts((prev) => ({
        ...prev,
        savedResumes: Array.isArray(data?.savedResumes) ? data.savedResumes : [],
      }))
      if (getActiveResume()?.resumeId === String(id)) clearActiveResume()
      toast.info('Saved resume deleted')
    } catch (error) {
      toast.error(error?.message || 'Could not delete that saved resume.')
    } finally {
      setDeletingId(null)
    }
  }

  // Phase 3 (Task 1) — DELETE a saved JOB through the compact "Delete Job?"
  // gate; DELETE /api/vault/jobs/{jobId} is an atomic $pull (only that job
  // leaves the savedJobs bucket — siblings + profile untouched).
  const deleteSavedJob = async (id) => {
    if (deletingId) return
    const confirmed = await confirmDestructive({
      title: 'Delete Job?',
      html: 'Permanently remove this saved job from Vault Saved Jobs?<br/>Your Master Vault profile and every other saved job are untouched.',
      confirmText: '🗑 Delete',
    })
    if (!confirmed) return
    setDeletingId(id)
    try {
      const response = await authFetch(VAULT_JOB_ENDPOINT(id), {
        method: 'DELETE',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Delete failed (HTTP ${response.status})`)
      }
      setArtifacts((prev) => ({
        ...prev,
        savedJobs: Array.isArray(data?.savedJobs) ? data.savedJobs : [],
      }))
      toast.info('Saved job deleted')
    } catch (error) {
      toast.error(error?.message || 'Could not delete that saved job.')
    } finally {
      setDeletingId(null)
    }
  }

  // Phase 5 (Task 3) — the interactive 4-stage application status selector:
  // PATCH /api/vault/jobs/{jobId}/status ('Saved' → 'Applied' →
  // 'Interviewing' → 'Rejected / Closed'). The backend stamps appliedAt on
  // the FIRST Applied marking and later stages preserve it; the response
  // refreshes the whole bucket so every card re-renders in sync.
  const changeJobStatus = async (job, status) => {
    const jobId = String(job?.jobId || '')
    if (!jobId || jobStatusId) return
    if (job?.status === status) return
    setJobStatusId(jobId)
    try {
      const data = await updateJobStatus(jobId, status)
      setArtifacts((prev) => ({
        ...prev,
        savedJobs: Array.isArray(data?.savedJobs) ? data.savedJobs : prev.savedJobs,
      }))
      const title = String(job?.title || '').trim() || 'Job'
      toast.success(`Updated "${title}" → ${status}`)
    } catch (error) {
      toast.error(error?.message || 'Could not update the job status.')
    } finally {
      setJobStatusId(null)
    }
  }

  // Phase 3 (Task 1) — BULK "Clear Storage": DELETE /api/vault/{resumes|jds|
  // jobs} empties EXACTLY ONE bucket (the 7 profile sections + the other
  // buckets are never touched). Gated by a STRICT SweetAlert2 warning naming
  // the exact count (cancel-focused, no dismiss-by-outside-click/Escape);
  // clearing Resume Storage also closes the active file session when it
  // pointed at a cleared unit.
  const CLEAR_STORAGE_CONFIG = {
    resumes: { endpoint: 'resumes', listKey: 'savedResumes', noun: 'saved resume', title: 'Clear ALL saved resumes?' },
    jds: { endpoint: 'jds', listKey: 'savedJDs', noun: 'saved JD', title: 'Clear ALL saved JDs?' },
    jobs: { endpoint: 'jobs', listKey: 'savedJobs', noun: 'saved job', title: 'Clear ALL saved jobs?' },
  }

  const clearStorage = async (bucketKey) => {
    const config = CLEAR_STORAGE_CONFIG[bucketKey]
    if (!config || clearingId) return
    const list = artifacts[config.listKey] || []
    if (list.length === 0) return
    const result = await Swal.fire({
      title: `<strong>${config.title}</strong>`,
      html: `This permanently deletes <b>ALL ${list.length}</b> ${config.noun}${list.length === 1 ? '' : 's'} from Vault storage.<br/><br/>This action <b>cannot be undone</b>. Your Master Vault profile and every other storage bucket are untouched.`,
      icon: 'warning',
      color: 'white',
      width: COMPACT_SWAL_WIDTH,
      customClass: COMPACT_SWAL_CLASS,
      showCancelButton: true,
      confirmButtonText: `<b>Yes, delete all ${list.length}</b>`,
      cancelButtonText: '<b>Keep them</b>',
      confirmButtonColor: '#ea580c',
      focusCancel: true,
      allowOutsideClick: false,
      allowEscapeKey: false,
    })
    if (!result.isConfirmed) return
    setClearingId(bucketKey)
    try {
      const response = await authFetch(VAULT_CLEAR_ENDPOINT(config.endpoint), {
        method: 'DELETE',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Clear failed (HTTP ${response.status})`)
      }
      setArtifacts((prev) => ({
        ...prev,
        savedJDs: Array.isArray(data?.savedJDs) ? data.savedJDs : prev.savedJDs,
        savedResumes: Array.isArray(data?.savedResumes) ? data.savedResumes : prev.savedResumes,
        savedCoverLetters: Array.isArray(data?.savedCoverLetters)
          ? data.savedCoverLetters
          : prev.savedCoverLetters,
        savedJobs: Array.isArray(data?.savedJobs) ? data.savedJobs : prev.savedJobs,
      }))
      if (bucketKey === 'resumes') {
        const activeId = String(getActiveResume()?.resumeId || '')
        const stillStored = (Array.isArray(data?.savedResumes) ? data.savedResumes : []).some(
          (item) => String(item?.id) === activeId,
        )
        if (activeId && !stillStored) clearActiveResume()
      }
      await refreshVault?.()
      toast.info(`Cleared ${config.noun} storage (${list.length} removed)`)
    } catch (error) {
      toast.error(error?.message || 'Could not clear that storage bucket.')
    } finally {
      setClearingId(null)
    }
  }

  // Developer console helpers (attached on mount, deleted on unmount):
  //   • window.stressDataTest() — the Subphase 2B stress seeder (Purification
  //     rename of window.seedVaultDummyData, which is kept as a TEMPORARY
  //     deprecated alias below). Populates the 7-section form with the dummy
  //     baseline (13/13 personal keys + 10 valid entries per section = exactly
  //     100% under the FINAL v2 completion model) and persists it via
  //     updateVault → PUT /api/vault (MongoDB). The one-shot localStorage
  //     trigger ('vyapardock_vault_seed' === '1', consumed immediately) still
  //     fires it on reload.
  //   • window.addAnshumanData() — loads Anshuman's complete, deduplicated
  //     profile compiled from both uploaded CVs (vaultAnshumanLoader.js) into
  //     the Master Profile Vault, matching the exact canonical master_vault /
  //     create_resume schema; PUT /api/vault canonicalizes it server-side and
  //     auto-extracts the hidden per-entry skillBags.
  // Guests hit the 401 error path with a visible toast until they sign in.
  useEffect(() => {
    const stressDataTest = async () => {
      try {
        const data = await updateVault(buildDummyVaultPayload())
        console.log('✅ Vault seeded with stress-test data and saved to MongoDB')
        toast.success(`Stress data seeded — completion ${data?.completion ?? '?'}%`)
        return data
      } catch (error) {
        console.error('[Vault] Stress seed failed:', error)
        toast.error(error?.message || 'Vault seeding failed — sign in with Google first?')
        return null
      }
    }
    const addAnshumanData = async () => {
      try {
        const data = await updateVault(buildAnshumanVaultPayload())
        console.log('✅ Anshuman profile loaded into the Master Vault and saved to MongoDB')
        toast.success(`Anshuman profile loaded — completion ${data?.completion ?? '?'}%`)
        return data
      } catch (error) {
        console.error('[Vault] Anshuman profile load failed:', error)
        toast.error(error?.message || 'Vault load failed — sign in with Google first?')
        return null
      }
    }
    window.stressDataTest = stressDataTest
    // TEMPORARY deprecated alias — the old Subphase 2B name keeps working
    // for existing bookmarks/docs; remove once everything moves to the new name.
    window.seedVaultDummyData = stressDataTest
    window.addAnshumanData = addAnshumanData

    let flagSet = false
    try {
      if (localStorage.getItem(VAULT_SEED_STORAGE_FLAG) === '1') {
        localStorage.removeItem(VAULT_SEED_STORAGE_FLAG) // consume immediately
        flagSet = true
      }
    } catch {
      // Storage unavailable — manual console seeding still works.
    }
    if (flagSet) stressDataTest()

    return () => {
      delete window.stressDataTest
      delete window.seedVaultDummyData
      delete window.addAnshumanData
    }
  }, [updateVault])

  // Subphase 2C — existingSkills context for the ingestion panels: every vault
  // technical-skill tag + every project skillstack tag. The backend dedupes
  // suggested skills against this list, so Garud never re-suggests owned skills.
  const existingSkillPool = useMemo(() => {
    const pool = []
    for (const group of draft.technicalSkills || []) {
      for (const tag of String(group.skillList || '').split(',')) {
        const trimmed = tag.trim()
        if (trimmed) pool.push(trimmed)
      }
    }
    for (const proj of draft.projects || []) {
      for (const tag of String(proj.skillstack || '').split(',')) {
        const trimmed = tag.trim()
        if (trimmed) pool.push(trimmed)
      }
    }
    return pool
  }, [draft])

  const toggleSection = (key) => {
    setOpenSections((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Phase 1 — drop the inline error for one field (identity-stable when the
  // key has no error, so no cascading re-renders).
  const clearFieldError = (errorKey) =>
    setEntryErrors((prev) => {
      if (!(errorKey in prev)) return prev
      const next = { ...prev }
      delete next[errorKey]
      return next
    })

  const setPersonalField = (key, value) => {
    clearFieldError(`personalDetails.${key}`)
    setDraft((prev) => ({
      ...prev,
      personalDetails: { ...prev.personalDetails, [key]: value },
    }))
  }

  // The single shared entry-write handler (the FieldControl grid AND the
  // ProjectIngestPanel both route through here). Subphase 2C — enforces the
  // v1 create_resume isCurrent ↔ endDate invariant for the four sections that
  // carry both fields:
  //   • checking "current" snaps endDate to "Present" — and because the input
  //     is disabled while current, "Present" is the only value it can hold
  //     (the builder's Projects.jsx watch effect does exactly this);
  //   • unchecking clears a "Present" endDate back to "" so the user can pick
  //     a real date (v1: the effect resets "Present" → ""; any other endDate
  //     value is untouched).
  // A hand-typed "Present" on an unlocked entry is left as typed (free-text
  // editor agency — the backend stores dates as entered and accepts it).
  const setEntryField = (section, index, key, value) => {
    // Phase 1 — editing a field immediately clears its inline error.
    clearFieldError(`${section}.${index}.${key}`)
    setDraft((prev) => ({
      ...prev,
      [section]: prev[section].map((item, i) => {
        if (i !== index) return item
        const next = { ...item, [key]: value }
        if (
          CURRENT_END_DATE_SECTIONS.has(section) &&
          (key === 'isCurrent' || key === 'endDate')
        ) {
          if (key === 'isCurrent') {
            next.endDate =
              value === true
                ? 'Present'
                : next.endDate === 'Present'
                  ? ''
                  : next.endDate
          }
        }
        return next
      }),
    }))
  }

  const addEntry = (section) => {
    const config = ENTRY_SECTIONS.find((s) => s.key === section)
    if (!config) return
    setDraft((prev) => ({
      ...prev,
      [section]: [
        ...prev[section],
        {
          ...config.emptyItem,
          // Client-side temp key for fresh (unsaved) entries — the backend
          // assigns the stable vault_id UUID on the next save.
          _uid: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      ],
    }))
  }

  const deleteEntry = (section, index) => {
    setDraft((prev) => ({
      ...prev,
      [section]: prev[section].filter((_, i) => i !== index),
    }))
  }

  const handleSave = async () => {
    if (!allowClick('vault-save')) return
    // Guardrail 1 — locked while a Garud AI request (README ingestion /
    // per-entry enhancer) is in flight.
    if (saving || garudAiBusy) return
    // Phase 1 — strict validation gate: email formats + the mandatory POR
    // date contract. Blank/malformed values fire INLINE field errors (the
    // responsible sections auto-open) and BLOCK the save — the backend PUT
    // /api/vault answers HTTP 422 for the same violation.
    const validationErrors = validateVaultDraft(draft)
    if (Object.keys(validationErrors).length > 0) {
      setEntryErrors(validationErrors)
      setOpenSections((prev) => {
        const next = new Set(prev)
        next.add('personalDetails')
        next.add('responsibilities')
        return next
      })
      toast.error(
        'Fix the highlighted fields — Positions of Responsibility need mandatory YYYY-MM-DD dates (unless Current), and emails must be valid single addresses.'
      )
      return
    }
    setEntryErrors({})
    setSaving(true)
    try {
      await updateVault(draftToVault(draft))
      // FINAL v2 polish — the save toast is simply "Vault saved"; the live
      // completion ring in the header already surfaces the percentage.
      toast.success('Vault saved')
    } catch (error) {
      toast.error(error?.message || 'Vault save failed')
    } finally {
      setSaving(false)
    }
  }

  if (authStatus === 'loading') {
    return (
      <div className={`${pageClasses} flex items-center justify-center px-6`}>
        <div className='w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center backdrop-blur-md'>
          <p className='animate-pulse font-[Poppins] text-lg font-bold text-white/70'>
            Opening your Master Vault…
          </p>
        </div>
      </div>
    )
  }

  if (authStatus === 'guest' || !user) {
    return (
      <div className={`${pageClasses} flex items-center justify-center px-6`}>
        <div className='max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center backdrop-blur-md'>
          <p className='text-4xl' aria-hidden='true'>🔒</p>
          <h1 className='mt-3 font-[Poppins] text-xl font-bold text-white'>
            Your Master Profile Vault
          </h1>
          <p className='mt-2 text-sm leading-relaxed text-white/55'>
            Sign in with Google from the navbar to open your vault — your
            master CV, skills and completion ring, saved securely to your
            account.
          </p>
        </div>
      </div>
    )
  }

  const bandColor = completionColor(completion)
  const filledPersonal = PERSONAL_FIELDS.filter(
    (field) => String(draft.personalDetails[field.key] || '').trim() !== '',
  ).length
  const saveButtonClasses =
    'cursor-pointer rounded-full border border-indigo-300/50 bg-indigo-500/25 px-6 py-2 font-[Braah_One] text-sm text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/40 disabled:opacity-50'

  return (
    <div className={`${pageClasses} px-4 py-8 sm:px-8`}>
      <div className='mx-auto flex w-full max-w-4xl flex-col gap-5'>
        {/* FINAL v2 — 4-tab Master Vault hub bar (URL-synced via ?tab=) */}
        <nav className='flex flex-wrap items-center gap-2' aria-label='Master Vault tabs'>
          {VAULT_TABS.map((tab) => {
            const active = activeTab === tab.id
            const count =
              tab.id === 'resumes'
                ? artifacts.savedResumes.length
                : tab.id === 'jds'
                  ? artifacts.savedJDs.length
                  : tab.id === 'cover-letters'
                    ? artifacts.savedCoverLetters.length
                    : tab.id === 'jobs'
                      ? artifacts.savedJobs.length
                      : null
            return (
              <button
                key={tab.id}
                type='button'
                aria-pressed={active}
                onClick={() => selectTab(tab.id)}
                className={
                  'flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all duration-200 ' +
                  (active
                    ? 'border-indigo-300/50 bg-indigo-500/25 text-indigo-100'
                    : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10 hover:text-white')
                }
              >
                <span aria-hidden='true'>{tab.icon}</span> {tab.label}
                {count !== null && (
                  <span className='rounded-full border border-white/15 bg-white/10 px-1.5 py-0.5 text-[9px]'>
                    {count}/{storageLimit}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
        {activeTab === 'user-info' && (
          <>
        {/* Header card — title, save action, completion bar + success badge */}
        <header className='flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <h1 className='font-[Poppins] text-2xl font-bold text-white md:text-3xl'>
              🗄️ Master Profile Vault
            </h1>
            {/* Guardrail 1 — aria-disabled (NOT HTML disabled) while Garud AI
                processes or a save is in flight, so spam clicks still register
                with the click guard inside handleSave. */}
            <button
              type='button'
              onClick={handleSave}
              aria-disabled={saving || garudAiBusy ? 'true' : undefined}
              title={garudAiBusy ? 'Wait for Garud AI to finish processing' : undefined}
              className={
                saveButtonClasses +
                (saving || garudAiBusy ? ' cursor-not-allowed opacity-50 saturate-50' : '')
              }
            >
              {saving ? 'Saving…' : '💾 Save Vault'}
            </button>
          </div>
          <p className='text-sm leading-relaxed text-white/55'>
            Your persistent master CV — every section mirrors the ATS-friendly
            resume schema. Saves are canonicalized server-side (skill-tag
            casing, stable vault IDs).
          </p>
          <div className='flex flex-col gap-1.5'>
            <div className='flex items-center justify-between text-xs font-bold'>
              <span style={{ color: bandColor }}>Vault completion: {completion}%</span>
              <span className='text-white/40'>
                {completion >= 80
                  ? 'Profile strong'
                  : completion >= 40
                    ? 'Getting there'
                    : 'Just started'}
              </span>
            </div>
            <div className='h-2.5 w-full overflow-hidden rounded-full bg-white/10'>
              <div
                className='h-full rounded-full transition-all duration-500'
                style={{ width: `${completion}%`, backgroundColor: bandColor }}
              />
            </div>
          </div>
          {completion >= 80 && (
            <div className='flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-200'>
              <span aria-hidden='true'>✓</span> Profile created successfully —
              your master vault is 80%+ complete.
            </div>
          )}
        </header>

        {/* Personal Details — the strict 13-key create_resume schema */}
        <SectionShell
          title='Personal Details'
          count={`${filledPersonal}/${PERSONAL_FIELDS.length}`}
          open={openSections.has('personalDetails')}
          onToggle={() => toggleSection('personalDetails')}
        >
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            {PERSONAL_FIELDS.map((field) => (
              <FieldControl
                key={field.key}
                field={field}
                value={draft.personalDetails[field.key]}
                error={entryErrors[`personalDetails.${field.key}`] || ''}
                onChange={(value) => setPersonalField(field.key, value)}
              />
            ))}
          </div>
        </SectionShell>

        {/* Six unlimited-entry sections (add / edit / delete) */}
        {ENTRY_SECTIONS.map((section) => {
          const entries = draft[section.key] || []
          return (
            <SectionShell
              key={section.key}
              title={section.title}
              count={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
              open={openSections.has(section.key)}
              onToggle={() => toggleSection(section.key)}
            >
              <div className='flex flex-col gap-4'>
                {entries.map((item, index) => (
                  <div
                    key={item.vault_id || item._uid || `${section.key}-${index}`}
                    className='relative rounded-2xl border border-white/10 bg-white/5 p-4 pt-10'
                  >
                    <button
                      type='button'
                      onClick={() => deleteEntry(section.key, index)}
                      aria-label={`Delete ${section.title} entry ${index + 1}`}
                      className='absolute right-3 top-3 cursor-pointer rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200 transition-all duration-200 hover:bg-rose-500/30'
                    >
                      ✕ Delete
                    </button>
                    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                      {section.fields.map((field) => {
                        const oneLiner = ONE_LINER_CONFIG[section.key]
                        // FINAL v2.1 — POR/AOC descriptions render through the
                        // shared OneLineDescriptionBox (crisp single-line input +
                        // integrated ✨ Enhance One-Liner + bounded undo) — the
                        // exact same UX as /create_resume.
                        if (oneLiner && field.key === oneLiner.fieldKey) {
                          return (
                            <OneLineDescriptionBox
                              key={field.key}
                              className='sm:col-span-2'
                              label={field.label}
                              value={item[field.key]}
                              onChange={(next) =>
                                setEntryField(section.key, index, field.key, next)
                              }
                              apiSection={oneLiner.apiSection}
                              fieldKey={oneLiner.fieldKey}
                              getEntry={() => item}
                              onRefined={(patch) =>
                                Object.entries(patch).forEach(([key, value]) =>
                                  setEntryField(section.key, index, key, value)
                                )
                              }
                            />
                          )
                        }
                        return (
                          <FieldControl
                            key={field.key}
                            field={field}
                            value={item[field.key]}
                            // v1 invariant: a current entry's endDate locks to "Present"
                            disabled={field.key === 'endDate' && Boolean(item.isCurrent)}
                            // Phase 1 — inline mandatory-date / format errors.
                            error={entryErrors[`${section.key}.${index}.${field.key}`] || ''}
                            onChange={(value) =>
                              setEntryField(section.key, index, field.key, value)
                            }
                          />
                        )
                      })}
                    </div>
                    {/* FINAL v2 polish — per-entry AI enhancement (per-button
                        spinner, error toast, guardrail warnings, one-click
                        undo). Sits directly under the description field grid;
                        for Projects it stacks above the ingestion panel. */}
                    {ENHANCE_CONFIG[section.key] && (
                      <VaultEnhanceButton
                        section={ENHANCE_CONFIG[section.key].apiSection}
                        fieldKey={ENHANCE_CONFIG[section.key].fieldKey}
                        mode={ENHANCE_CONFIG[section.key].mode}
                        label={ENHANCE_CONFIG[section.key].label}
                        hint={ENHANCE_CONFIG[section.key].hint}
                        entry={item}
                        onApply={(value) =>
                          setEntryField(
                            section.key,
                            index,
                            ENHANCE_CONFIG[section.key].fieldKey,
                            value
                          )
                        }
                      />
                    )}
                    {section.key === 'projects' && (
                      <ProjectIngestPanel
                        project={item}
                        existingSkills={existingSkillPool}
                        onChange={(key, value) => setEntryField(section.key, index, key, value)}
                      />
                    )}
                  </div>
                ))}
                <button
                  type='button'
                  onClick={() => addEntry(section.key)}
                  className='self-start cursor-pointer rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-bold text-emerald-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/30'
                >
                  ＋ Add Entry
                </button>
              </div>
            </SectionShell>
          )
        })}

        {/* Bottom save repeat (mobile-friendly reach) */}
        <div className='flex justify-end pb-4'>
          <button
            type='button'
            onClick={handleSave}
            aria-disabled={saving || garudAiBusy ? 'true' : undefined}
            title={garudAiBusy ? 'Wait for Garud AI to finish processing' : undefined}
            className={
              saveButtonClasses +
              (saving || garudAiBusy ? ' cursor-not-allowed opacity-50 saturate-50' : '')
            }
          >
            {saving ? 'Saving…' : '💾 Save Vault'}
          </button>
        </div>
          </>
        )}

        {/* Phase 3 — the four storage tabs (Resume Storage · Cover Letters ·
            JD Storage · Saved Jobs). Every surface carries the shared
            StorageCapacityBar; Resume Storage / JD Storage / Saved Jobs carry
            the orange bulk Clear Storage button. The "+ Create Blank Resume"
            action card inside Resume Storage renders ONLY for Create Resume
            flow arrivals. */}
        {activeTab === 'resumes' && (
          <ResumeStorageTab
            resumes={artifacts.savedResumes}
            showCreateBlank={showCreateBlank}
            onDelete={requestDeleteResume}
            onLoad={loadResumeIntoEditor}
            onLoadQuickCraft={loadResumeIntoQuickCraft}
            onRename={renameResume}
            deletingId={deletingId}
            limit={storageLimit}
            onClear={() => clearStorage('resumes')}
            clearingId={clearingId}
          />
        )}
        {activeTab === 'cover-letters' && (
          <CoverLetterTab count={artifacts.savedCoverLetters.length} limit={storageLimit} />
        )}
        {activeTab === 'jds' && (
          <JDStorageTab
            jds={artifacts.savedJDs}
            limit={storageLimit}
            onDelete={(id) => deleteArtifact('jd', id, 'savedJDs')}
            onClear={() => clearStorage('jds')}
            deletingId={deletingId}
            clearingId={clearingId}
          />
        )}
        {activeTab === 'jobs' && (
          <SavedJobsTab
            jobs={artifacts.savedJobs}
            limit={storageLimit}
            onDelete={deleteSavedJob}
            onClear={() => clearStorage('jobs')}
            onStatusChange={changeJobStatus}
            deletingId={deletingId}
            clearingId={clearingId}
            statusUpdatingId={jobStatusId}
          />
        )}
      </div>

      {/* Phase 2 (Task 2/3) — the unified floating Garud button (the same 🦅
          orb contract as /edit_resume + /quick_craft). Notifications-only on
          /vault: the entry-enhancement + ingestion triggers' guardrail/
          contract warnings and fallback notes land in its unread inbox. */}
      <FloatingGarudDock />
    </div>
  )
}

export default VaultPage