import { useState, useEffect, useRef, useCallback } from 'react'
import { useForm } from "react-hook-form"
import { useLocation, useBlocker, useNavigate } from 'react-router'
import FormEntry from './FormEntry/FormEntry'
import PagePreview from './PagePreview/PagePreview'
import { DataContext } from './DataContext'
import Swal from 'sweetalert2'
import { toast } from 'react-toastify';
import AICopilotBar from './FormEntry/FEComponents/AICopilotBar'
import TemplateSwitcher from './PagePreview/TemplateSwitcher'
// Phase 3 (Task 5) — the /view_form action bar renders the shared
// ViewFormSaveActions pair (ONE hook instance: both save buttons lock
// together with an inline spinner while any save is in flight).
import { ViewFormSaveActions } from './FormEntry/FEComponents/SaveToVaultButton'
import {
  normalizeAiDraft,
  normalizeSuggestedSkillGroups,
  loadPendingSkillGroups,
  persistPendingSkillGroups,
  collectPendingGarudEntries,
  RESUME_STRING_KEYS,
  KARMAN_HANDOFF_STORAGE_KEY,
  QUICKCRAFT_HANDOFF_STORAGE_KEY,
  QUICKCRAFT_RESUME_STORAGE_KEY,
} from './FormEntry/FEComponents/aiDraftUtils'
import ActiveResumeBadge from '../Vault/ActiveResumeBadge'
import {
  clearActiveResume,
  getActiveResume,
  getResumeSavedSnapshotKey,
  markResumeSaved,
  setActiveResume,
  useActiveResume,
} from '../Vault/activeResumeStore'
// Phase 6 (Task 3) — the contextual "Load from Saved Resumes" quick-action
// above the live paper reads the user's Vault Resume Storage buckets.
import { useAuth } from '../Auth/AuthContext'
// Phase 5 (Task 4) — the /view_resume action bar's "Apply to Saved Job ▾"
// shortcut (Vault Saved Jobs picker + the Mark Applied tracking toast with
// the active resume's provenance).
import { ApplyToSavedJobDropdown } from '../common/ApplyToSavedJobDropdown'
import { deriveSectionOrder } from '../QuickCraftWorkspace/canvasModel'
// VECTOR-PDF — the direct @react-pdf/renderer blob download behind every
// "Download PDF ↓" button (true selectable vector text; NO print dialog,
// NO canvas capture — the window.print() pipeline is fully retired here).
import { downloadVectorResumePdf } from '../resume/resumePdf'
import { API_BASE_URL } from '../../config'
// Phase 6C (Task 1) — `stableKey` (exported) hashes the live form with the
// EXACT function the save hook used when the unit was persisted, so the
// "Unsaved Changes" blocker can tell a saved file from a genuinely edited one.
import { stableKey, useSaveResumeToVault } from '../Vault/useSaveResumeToVault'
import { useGarudRequestsActive } from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'
import { serializeResumeToText } from './utils/serializeResume'
import {
  clearStoredPrebuiltResume,
  clearStoredResults,
  normalizeDiagnostic,
  persistResults,
  storePrebuiltResume,
} from '../Karman_o_meter/ROMContext'

const RESUME_TEMPLATE_IDS = ['classic', 'modern', 'minimal']

// Components:
//One div containing Live resume score and form
// Another div containing page Preview

const CreateResume = () => {
  const FORM_STEPS = ['personal_details', 'education', 'professional_experience', 'projects', 'technical_skills', 'positions_of_responsibility', 'achievements_and_certifications', 'view_form']

  const [Data, setData] = useState({}) // These will be passed down as context.

  // Hoisted ABOVE handleResetAllData (which re-baselines the step index) so
  // the declaration always precedes its first access — the react-hooks v7
  // immutability rule flags the old declared-below-usage order.
  const [currentIndex, setCurrentIndex] = useState(0)

  // Phase 2 — AI Resume Studio state. Populated when a grounded AI draft
  // handoff (sessionStorage key 'vyapardock_ai_resume') arrives from the
  // Karman-o-meter results page.
  const [aiDraftMeta, setAiDraftMeta] = useState({ active: false, warnings: [], iteration: 1, jobDescription: '' })
  const [draftHistory, setDraftHistory] = useState([])

  // Hoisted above getCachedData so the route-aware entry gate can read
  // location.state (the belt-and-braces Path-A signal beside the one-time
  // consumed 'vyapardock_karman_handoff' sessionStorage flag).
  const location = useLocation()

  // StrictMode latch for the "Garud has made changes to your CV" toast: the
  // draft-ingestion handler (getCachedData's AI branch) can be invoked twice
  // under React StrictMode's double-mounting, so the Path-A notice fires AT
  // MOST ONCE per component lifetime (useRef persists across the simulated
  // remount). Never triggered from an effect.
  const garudDraftNoticeRef = useRef(false)

  // Subphase 2D latch for the "QuickCraft resume loaded into the editor"
  // toast (same StrictMode double-mount proof as the Garud notice above).
  const quickCraftNoticeRef = useRef(false)

  // Purification latch for the handoff-FAILURE notice (empty / unreadable
  // snapshot — the silent blank-editor symptom). Same StrictMode proof.
  const handoffErrorNoticeRef = useRef(false)

  // Phase 3 (Task 5) — the "← Back to QuickCraft" handoff button was removed
  // from the /view_form action bar (redundant — QuickCraft stays one click
  // away in the navbar), so the carried canvas id map ref is gone with it.

  // Path-A auto-open gate for the Garud popover: flipped true ONLY when a
  // Garud draft handoff arrives DIRECTLY from /karman_o_meter. Path-B
  // arrivals (Home / other routes, refreshes) keep it false, so the FAB
  // re-key mount inside AICopilotBar opens the popover on Karman arrivals
  // only — every other arrival stays closed with a badge-only unread state.
  const [garudAutoOpen, setGarudAutoOpen] = useState(false)

  // One-time Karman handoff consumption — runs EXACTLY ONCE per fiber
  // instance (the StrictMode double-render sees the already-populated ref and
  // skips), during render and BEFORE both the RHF default-values resolver and
  // the load-gate effect run, so the Path-A detection is fully
  // order-independent. Replaces the old getCachedData flag read + the
  // persistent location.state.from fallback (which could misclassify a
  // refresh or back-navigation as a Karman arrival).
  const karmanEntryRef = useRef(null)
  if (karmanEntryRef.current === null) {
    // Subphase 2D — consume BOTH one-time handoff flags (Karman Path A and
    // the QuickCraft "Proceed to Editor" handoff) exactly once per fiber.
    let karmanHandoff = null
    let quickCraftHandoff = null
    try {
      karmanHandoff = sessionStorage.getItem(KARMAN_HANDOFF_STORAGE_KEY)
      quickCraftHandoff = sessionStorage.getItem(QUICKCRAFT_HANDOFF_STORAGE_KEY)
    } catch {
      // storage may be unavailable; ignore
    }
    try {
      if (karmanHandoff) sessionStorage.removeItem(KARMAN_HANDOFF_STORAGE_KEY)
      if (quickCraftHandoff) sessionStorage.removeItem(QUICKCRAFT_HANDOFF_STORAGE_KEY)
    } catch {
      // storage may be unavailable; ignore
    }
    // Purification (5A fix) — the QuickCraft / saved-resume payload is now
    // consumed ATOMICALLY with its flag, HERE in the render phase: the flag
    // and the payload travel together on the ref (never re-read from storage
    // inside the async resolver), the never-removed stale payload key is
    // cleared, and a corrupt/empty snapshot is detectable up front instead
    // of silently hydrating the blank default state (the "saved resume opens
    // an empty editor" diagnosis: the two-stage flag-then-payload read had
    // no validation — any missing/empty/corrupt piece fell through to a
    // blank form with no notice).
    let quickCraftPayload = null
    let quickCraftPayloadCorrupt = false
    try {
      const qcRaw = sessionStorage.getItem(QUICKCRAFT_RESUME_STORAGE_KEY)
      sessionStorage.removeItem(QUICKCRAFT_RESUME_STORAGE_KEY)
      if (qcRaw) {
        try {
          quickCraftPayload = JSON.parse(qcRaw)
        } catch {
          quickCraftPayload = null
          quickCraftPayloadCorrupt = true
        }
      }
    } catch {
      // storage may be unavailable; ignore
    }
    karmanEntryRef.current = {
      fromKarman: karmanHandoff === '1',
      fromQuickCraft: quickCraftHandoff === '1' || quickCraftPayload !== null,
      quickCraftPayload,
      quickCraftPayloadCorrupt,
    }
  }

  // Interactive staging pool for the backend's suggested_skill_groups —
  // semantically categorized unverified skills reviewed inside the Garud
  // popover (never on the CV until explicitly accepted). Initialized from
  // localStorage 'vyapardock_pending_skills' so refreshes keep review
  // progress; every mutation goes through updatePendingSkillGroups which
  // normalizes state AND persists it.
  const [pendingSkillGroups, setPendingSkillGroups] = useState(() => loadPendingSkillGroups() ?? [])
  // useCallback-stable (all deps are module imports / stable setState
  // setters) so handleResetAllData can depend on it without the
  // "dependencies change on every render" finding.
  const updatePendingSkillGroups = useCallback((groups) => {
    const clean = normalizeSuggestedSkillGroups(groups)
    setPendingSkillGroups(clean)
    persistPendingSkillGroups(clean)
    return clean
  }, [])

  // Phase 2 — Multi-template resume switcher. Persisted across reloads under
  // 'vyapardock_resume_template'; consumed by Page/TitleField/Separator/Header/
  // Skills through DataContext and applied as data-template on .papertoprint.
  const [selectedTemplate, setSelectedTemplateState] = useState(() => {
    try {
      const saved = localStorage.getItem('vyapardock_resume_template')
      return RESUME_TEMPLATE_IDS.includes(saved) ? saved : 'classic'
    } catch {
      return 'classic'
    }
  })
  const setSelectedTemplate = (templateId) => {
    if (!RESUME_TEMPLATE_IDS.includes(templateId)) return
    setSelectedTemplateState(templateId)
    try {
      localStorage.setItem('vyapardock_resume_template', templateId)
    } catch {
      // storage may be unavailable; ignore
    }
  }

  // Phase 4 — Garud (🦅 The VyaparBot) is a floating bottom-right FAB +
  // popover (AICopilotBar), so no top-bar visibility state lives here
  // anymore: the widget manages its own open/minimize state and auto-opens
  // exactly once on arrival from "Enhance using Garud" via the re-key mount
  // at the bottom of the JSX below (no effects required).


  

  // Purification — SHARED resume-handoff ingestion, used by BOTH arrival
  // channels: (1) the Vault "Load into Editor →" ROUTER-STATE load
  // (location.state.loadResume — Task 2: no browser storage involved) and
  // (2) the QuickCraft "Proceed to Editor" one-time channel. Validates the
  // snapshot, pre-accepts aiStatus (user-curated entries never trip the
  // review gate), applies the template + image, carries the canvas id map +
  // the atomic resumeId session, and surfaces an explicit error toast on an
  // empty/corrupt payload instead of silently hydrating blank. Returns the
  // normalized draft, or null when the payload is unusable.
  const ingestResumePayload = (payload) => {
    const sectionKeys = [
      'education', 'experiences', 'projects',
      'technicalskills', 'responsibilities', 'achievementsandcertifications',
    ]
    if (!payload || typeof payload !== 'object') {
      if (!handoffErrorNoticeRef.current) {
        handoffErrorNoticeRef.current = true
        toast.error(
          karmanEntryRef.current?.quickCraftPayloadCorrupt
            ? 'The resume handoff payload could not be read — the editor opened blank. Please retry from QuickCraft or Vault Resume Storage.'
            : 'The resume handoff arrived without a snapshot — the editor opened blank. Please retry from QuickCraft or Vault Resume Storage.'
        )
      }
      return null
    }
    const draft = normalizeAiDraft(payload?.draft ?? payload)
    // Empty-snapshot guard: no personal content AND no section entries →
    // refuse the silent blank hydration with an explicit notice.
    const hasContent =
      RESUME_STRING_KEYS.some((key) => String(draft[key] || '').trim() !== '') ||
      sectionKeys.some((section) => (draft[section] || []).length > 0)
    if (!hasContent) {
      if (!handoffErrorNoticeRef.current) {
        handoffErrorNoticeRef.current = true
        toast.error(
          'The saved resume snapshot is empty — it may have been saved before the snapshot format was fixed. The editor opened blank.'
        )
      }
      return null
    }
    ;['education', 'experiences', 'projects', 'responsibilities', 'achievementsandcertifications'].forEach((section) => {
      draft[section] = (draft[section] || []).map((item) => ({ ...item, aiStatus: 'accepted' }))
    })
    const payloadTemplate = typeof payload?.template === 'string' && RESUME_TEMPLATE_IDS.includes(payload.template)
      ? payload.template
      : ''
    const payloadImage = typeof payload?.image === 'string' ? payload.image : ''
    if (payloadImage && payloadTemplate && payloadTemplate !== 'classic') draft.imageUrl = payloadImage
    if (payloadTemplate) setSelectedTemplate(payloadTemplate)
    // Purification — the loaded unit's atomic resumeId + title become the
    // ACTIVE file session (module store): Save from the builder updates the
    // SAME unit in place, and the session is shared with QuickCraft so both
    // workspaces write the same atomic file.
    if (payload?.resumeId) {
      setActiveResume({ resumeId: String(payload.resumeId), title: String(payload.title || '') })
    }
    if (!quickCraftNoticeRef.current) {
      quickCraftNoticeRef.current = true
      toast.success(
        payload?.source === 'saved-resume'
          ? 'Saved resume loaded into the editor'
          : 'QuickCraft resume loaded into the editor'
      )
    }
    // Phase 6C (Task 1) — MS Word–STYLE clean state: a loaded saved unit
    // persists EXACTLY this draft, so the session starts CLEAN — leaving
    // /view_resume (or any route) without editing never pops the stray
    // "Unsaved Changes" modal. Any subsequent keystroke diverges the live
    // form from this snapshot and re-arms the guard for genuine edits.
    markResumeSaved(
      stableKey({ data: draft, template: payloadTemplate || selectedTemplate || 'classic' })
    )
    return draft
  }

  // getCachedData + useForm are declared ABOVE handleResetAllData so the
  // reset callback's eager useCallback dep array can list `methods` without
  // hitting its TDZ (no render-phase ref binding needed — the react-hooks v7
  // refs rule forbids that).
  const getCachedData = async () => {
    try {
      // Purification (Task 2) — ROUTER-STATE saved-resume load (Vault "Load
      // into Editor →"): hydrates DIRECTLY from location.state (the saved
      // resume state never touches browser storage — the "browser storage is
      // not accessible" failure mode is gone). Highest priority: an explicit
      // user action on this navigation.
      const stateLoad = location.state?.loadResume
      if (stateLoad && typeof stateLoad === 'object') {
        const hydrated = ingestResumePayload(stateLoad)
        if (hydrated) return hydrated
      }
      // Route-aware entry gate — PATH A ONLY. The one-time Karman handoff
      // flag was already consumed (exactly once per mount, order-independently)
      // during render by karmanEntryRef above, so this resolver never races
      // the load-gate effect over the flag and a refresh can never re-trigger
      // the Path-A experience.
      const fromKarman = karmanEntryRef.current?.fromKarman === true

      // Phase 2: a grounded AI draft (sessionStorage 'vyapardock_ai_resume')
      // is auto-ingested ONLY on a direct /karman_o_meter arrival (Path A):
      // the form hydrates with the drafted CV on the very first render (no
      // empty-form flash), the single non-blocking toast fires (latched) and
      // the Garud popover auto-opens. Every OTHER arrival (Path B — Home /
      // any other route, refreshes) hydrates BLANK here; saved progress is
      // restored exclusively through the "Load previous progress?" dialog
      // fired by the StrictMode-proof load-gate effect below.
      const aiRaw = sessionStorage.getItem('vyapardock_ai_resume')
      if (fromKarman && aiRaw) {
        const aiPayload = JSON.parse(aiRaw)
        // FINAL v2.1 — `manual: true` marks the "Edit Manually in Builder"
        // handoff (KarmanResultsPage): hydrate the parsed CV SILENTLY — no
        // "Garud has made changes" toast, no auto-opened popover (the
        // suggestedSkills banner owns the manual entry experience).
        const manualHandoff = aiPayload?.manual === true
        const cleanDraft = normalizeAiDraft(aiPayload?.draft ?? aiPayload)
        setAiDraftMeta({
          active: true,
          warnings: Array.isArray(aiPayload?.warnings)
            ? aiPayload.warnings.filter((w) => typeof w === 'string')
            : [],
          iteration:
            typeof aiPayload?.iteration === 'number' && aiPayload.iteration >= 1
              ? Math.floor(aiPayload.iteration)
              : 1,
          jobDescription:
            typeof aiPayload?.job_description === 'string' ? aiPayload.job_description : '',
        })
        setDraftHistory([cleanDraft])
        // Staged suggested-skill pool: prefer the persisted localStorage state
        // (survives refreshes with accept/dismiss progress intact); fall back
        // to the fresh handoff payload on first arrival from the results page.
        const storedPending = loadPendingSkillGroups()
        updatePendingSkillGroups(
          storedPending ?? normalizeSuggestedSkillGroups(aiPayload?.suggested_skill_groups)
        )
        // PATH A notice (direct from /karman_o_meter): Garud WAS involved in
        // drafting (the 'vyapardock_ai_resume' handoff is present) — fire a
        // single NON-BLOCKING toast, guarded by the useRef latch (StrictMode
        // double-mount proof; the one-shot flag was consumed at render time,
        // so a refresh can never re-fire it). The old blocking "Garud has
        // drafted your CV" SweetAlert2 modal is intentionally gone. The FINAL
        // v2.1 `manual` handoff skips BOTH notices — the user chose the manual
        // path (banner-led; the popover stays available via the FAB).
        if (!manualHandoff && !garudDraftNoticeRef.current) {
          garudDraftNoticeRef.current = true
          toast.success('Garud has made changes to your CV')
        }
        // Path A is the ONLY route that auto-opens the Garud popover; Path-B
        // arrivals (Home / other routes, refreshes) keep the FAB closed with
        // a badge-only unread state (and so does the manual handoff).
        if (!manualHandoff) setGarudAutoOpen(true)
        return cleanDraft
      }
      // Subphase 2D — QuickCraft handoff: the assembled canonical draft
      // (sessionStorage 'vyapardock_quickcraft_resume', written by
      // QuickCraftWorkspace's "Proceed to Editor") hydrates the form DIRECTLY
      // on a flagged arrival — the load gate below skips the stale "Load
      // previous progress?" dialog exactly like the Karman Path-A flow.
      // Every entry is user-curated on the canvas, so the Garud review gate
      // is pre-satisfied: aiStatus flips to 'accepted' (no pending-review
      // block on final submission). The optional template + single image ride
      // alongside the draft — imageUrl is re-injected AFTER normalizeAiDraft
      // (which only rebuilds the strict 14 scalar keys) and only on the two
      // left-aligned templates (classic hides the image slot).
      // Subphase 2D — QuickCraft "Proceed to Editor" handoff: the payload was
      // consumed atomically with its one-time flag during render
      // (karmanEntryRef); the shared ingester validates it (an empty/corrupt
      // snapshot is EXPLICITLY reported, never a silent blank hydration),
      // pre-accepts aiStatus, applies template/image, carries the canvas id
      // map and opens/continues the atomic resumeId session.
      const fromQuickCraft = karmanEntryRef.current?.fromQuickCraft === true
      if (fromQuickCraft) {
        const qcDraft = ingestResumePayload(karmanEntryRef.current?.quickCraftPayload)
        return qcDraft ?? {}
      }
      // Path B (and the Path-A manual suggestedSkills handoff): the form
      // hydrates BLANK on first render — FINAL v2.1 removed the startup
      // "Load previous progress?" load-gate dialog; saved resumes load from
      // Master Vault → Resume Storage. This resolver NEVER shows a dialog:
      // an awaited Swal.fire inside this async default-values resolver was
      // the root cause of the swallowed Home load dialog — React StrictMode
      // double-invocation produced two concurrent chains whose Swal.fire
      // calls replaced each other (SweetAlert2 is a singleton), resolving the
      // first popup with a programmatic 'close' dismissal the user never made
      // while the two chains raced on what hydrated the form.
      return {}
    } catch {
      toast.error("Failed to parse local storage.");
      return {}
    }
  } // For local reloads, globally backend is required

  const methods = useForm({
    defaultValues: getCachedData, // This is an async function now, and invoking it like getCachedData() will return a promise thatll crash the code.
    mode: 'onChange'
  })// Default values loaded from recent cached data

  const { formState: { isDirty } } = methods; // or useForm()

  // --- Phase 6 (Task 3) — context-aware "Load from Saved Resumes" -----------
  // Rendered ONLY for Homepage Create Resume → Manual Builder arrivals
  // (router state { source: 'home_create' } — set exclusively by Home's
  // ModeChooserModal; /vault, /quick_craft and /karman_o_meter handoffs
  // never pass it), ONLY while the user has typed/modified NOTHING yet
  // (isDirty false + no load performed), and ONLY when the Vault actually
  // holds saved resumes. The moment the user types or modifies any field
  // (isDirty flips) — or loads one — the pill hides itself automatically.
  const { vault } = useAuth()
  const savedResumes = Array.isArray(vault?.savedResumes) ? vault.savedResumes : []
  const [savedResumePickerOpen, setSavedResumePickerOpen] = useState(false)
  const [savedResumeLoaded, setSavedResumeLoaded] = useState(false)
  const showSavedResumePill =
    !location.pathname.endsWith('/view_form') &&
    location.state?.source === 'home_create' &&
    !isDirty &&
    !savedResumeLoaded &&
    savedResumes.length > 0

  // Hydrate the picked saved resume through the SAME shared ingestion as the
  // Vault "Load into Editor →" handoff (snapshot validation, aiStatus
  // pre-accept, template + atomic resumeId session, explicit error toast on
  // an empty/corrupt payload) — then reset the form onto the hydrated draft.
  const loadSavedResumeFromPicker = (resume) => {
    const snapshot = resume?.resumeData || resume?.data || resume?.draft
    if (!snapshot || typeof snapshot !== 'object' || Object.keys(snapshot).length === 0) {
      toast.error('This saved resume has no snapshot data — it cannot be loaded.')
      return
    }
    const hydrated = ingestResumePayload({
      ...resume,
      draft: snapshot,
      source: 'saved-resume',
    })
    if (!hydrated) return
    methods.reset(hydrated)
    setSavedResumePickerOpen(false)
    setSavedResumeLoaded(true)
  }

  // useCallback-stable (both deps are stable: the RHF methods object + the
  // useCallback'd pool updater) so downstream consumers (the DataContext's
  // Clear Form handler) can list it without "dependencies change on every
  // render" findings.
  const handleResetAllData = useCallback(() => {
    // Phase 2: drop any pending AI draft handoff + studio state. (FINAL v2.1 —
    // the browser localStorage resume cache is retired; resumes persist in the
    // MongoDB Master Vault, so there is no local progress storage to wipe.)
    try { sessionStorage.removeItem('vyapardock_ai_resume') } catch { /* ignore */ }
    // "Start new" full wipe — also clear the stored Karman audit grounding
    // (JD + extracted resume text) and any stored live-draft prebuilt
    // handoff, so resume progress, JD and Garud state ALL return to a
    // completely blank slate (the Clear Form / "Start new" path).
    clearStoredResults()
    clearStoredPrebuiltResume()
    // Purification — "Start new" / Clear Form also CLOSES the active saved-
    // resume file session (a blank resume is no longer "the" open file).
    clearActiveResume()
    setAiDraftMeta({ active: false, warnings: [], iteration: 1, jobDescription: '' })
    setDraftHistory([])
    // Clear the staged suggested-skill review pool as well — this is also the
    // "Clear Form" sync path (Stepper triggerResetPrompt): every Garud
    // notification source dies with the reset — the staging pool (badge
    // counts), the form's pending aiStatus entries + [VERIFY] markers (badge
    // counts), the draft metadata (aiDraftMeta incl. warnings/JD + the FAB
    // auto-open gate) and the version history — leaving a fully blank,
    // notification-free resume.
    updatePendingSkillGroups([])
    // Retire the draft-ingestion notice latch so a NEW Garud handoff in the
    // same session can notify again, and close the Path-A auto-open gate.
    garudDraftNoticeRef.current = false
    setGarudAutoOpen(false)

    // Clear out the live React Hook Form state memory cache. 
    // Passing an empty object {} clears out every array matrix, checkbox, and text field instantly.
    // CLEAN BASELINE: reset() re-baselines the form so isDirty flips back to
    // false — a blank form (this "No" / Clear-Form path) NEVER triggers a
    // false "Save changes?" navigation warning; any subsequent edit
    // immediately re-arms the useBlocker guard.
    methods.reset({
      firstname: '',
      lastname: '',
      currRole: '',
      currOrg: '',
      phone: '',
      altphone: '',
      email: '',
      organisationalEmail: '',
      github: '',
      linkedin: '',
      city: '',
      state: '',
      country: '',
      postalcode: '',
      education: [],
      experiences: [],
      projects: [],
      technicalskills: [],
      responsibilities: [],
      achievementsandcertifications: []
    });

    // Reset the step index back to the beginning page
    setCurrentIndex(0);
    toast.info("All form fields reset to default.");
  }, [methods, updatePendingSkillGroups]);

  const handleResetCurrentPage = async () => {
    const currentStepName = FORM_STEPS[currentIndex];
    if (!currentStepName) return;

    const confirmClear = await Swal.fire({
      title: "<strong>Are you sure you want to clear this page?</strong>",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      color: 'white',
      customClass: {
        popup: 'bg-moonwalker',
        title: 'font-[Freeman] !text-[43px]',
        htmlContainer: 'font-[Braah_One]'
      },
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Nope, It was a mistake."
    })
    if (!confirmClear.isConfirmed) return;

    const updatedData = { ...methods.getValues() };

    if (currentStepName === 'personal_details') {
      // Phase 1 — the 14-key personal schema (organisationalEmail added).
      const personalKeys = ['firstname', 'lastname', 'currRole', 'currOrg', 'phone', 'altphone', 'email', 'organisationalEmail', 'github', 'linkedin', 'city', 'state', 'country', 'postalcode'];
      personalKeys.forEach(key => updatedData[key] = '');
    } else {
      const stepToDataKey = {
        'education': 'education',
        'professional_experience': 'experiences',
        'projects': 'projects',
        'technical_skills': 'technicalskills',
        'positions_of_responsibility': 'responsibilities',
        'achievements_and_certifications': 'achievementsandcertifications'
      };

      const dataKey = stepToDataKey[currentStepName];
      if (dataKey) {
        updatedData[dataKey] = []; // Clear the array
      }
    }

    // Force React Hook Form to update
    methods.reset(updatedData);

    toast.info("Form reset to default.");
  };

  useEffect(() => {
    const handleBeforeUnload = (e) => { // This is the 'Leave Site?' Warning.
      // Only trigger if there are unsaved changes
      if (!isDirty) return;

      e.preventDefault();
      e.returnValue = ''; // requirement for modern browsers to show the prompt
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // The React Compiler advisory below is a KNOWN React Hook Form limitation:
  // useForm()'s watch() function cannot be safely memoized, so the compiler
  // conservatively SKIPS memoizing this component (identical runtime behavior
  // to the pre-rule baseline — this subscription line is pre-existing and
  // intentionally unchanged). Suppressed here so the lint budget stays at
  // zero new findings.
  // eslint-disable-next-line react-hooks/incompatible-library
  const liveData = methods.watch() //This will watch the livedata of the form

  // The "Unsaved Changes" save prompt should only guard EXITS from the Resume
  // Builder — step-to-step navigation (Next -> / <- Prev) inside /edit_resume
  // (Phase 1 canonical route) or the legacy /create_resume / /create-resume
  // redirect targets must never pop the modal. Progress is instead backed up
  // silently to localStorage by Stepper.handleNext / handlePrev.
  const isResumeBuilderPath = (pathname) =>
    pathname.startsWith('/edit_resume') ||
    pathname.startsWith('/create_resume') ||
    pathname.startsWith('/create-resume');

  // Guardrail 1 (FINAL v2.1) — while ANY per-entry Garud AI enhancement
  // (✨ Enhance with Garud / ✨ Enhance One-Liner) is in flight, Save Resume /
  // Approve & Finalize / Download PDF stay locked (counter in
  // utils/garudRequests.js — every call site brackets its request).
  const garudAiBusy = useGarudRequestsActive()
  // Phase 5 (Task 4) — the active saved-resume "file" session ({ resumeId,
  // title } | null): feeds the /view_form "Apply to Saved Job ▾" dropdown so
  // the Mark Applied confirm can link the submitted job to this exact resume
  // version (appliedResumeId / appliedResumeTitle provenance) and the
  // dropdown can auto-highlight any job already applied with THIS file.
  const activeResume = useActiveResume()
  // FINAL v2.1 — the "Unsaved Changes" blocker's Save now snapshots the live
  // resume DIRECTLY into the MongoDB Master Vault Resume Storage (the browser
  // localStorage progress cache is fully retired — resumes persist in the Vault).
  const { saveResume } = useSaveResumeToVault()

  const blocker = useBlocker( // This is for asking the save prompt
    ({ currentLocation, nextLocation }) => {
      if (!isDirty) return false;
      if (currentLocation.pathname === nextLocation.pathname) return false;
      // Allow seamless step-to-step navigation inside the Resume Builder
      if (isResumeBuilderPath(currentLocation.pathname) && isResumeBuilderPath(nextLocation.pathname)) {
        return false;
      }
      // Phase 6C (Task 1) — MS Word–STYLE stray-modal fix: when the open file
      // is ALREADY SAVED and the live form still byte-matches the persisted
      // Vault snapshot (the key useSaveResumeToVault stamped on the last
      // successful save / load), there are NO genuine unsaved edits — the
      // "Unsaved Changes" SwAl is suppressed and the navigation proceeds
      // (e.g. /view_resume → /karman_o_meter on a clean saved resume). Any
      // real keystroke diverges the snapshot and re-arms the guard.
      const savedKey = getResumeSavedSnapshotKey();
      if (savedKey) {
        const liveValues = methods.getValues() || {};
        if (
          stableKey({ data: liveValues, template: selectedTemplate || 'classic' }) === savedKey
        ) {
          return false;
        }
      }
      return true;
    }
  );

  
  useEffect(() => {
    if (blocker.state === "blocked") {
      // ALWAYS confirm before leaving with unsaved changes. The old
      // `!cache || checkObjectEmpty(cache)` bypass silently proceeded
      // (swallowing the "Save changes?" warning) whenever the MOUNT-TIME
      // cache snapshot was blank — exactly the case for fresh visits,
      // "start new" resets and Garud draft arrivals (the resolver writes the
      // cache AFTER that snapshot was taken) — so manual edits, loaded
      // history and Garud drafts alike went unguarded. The guard is now
      // purely isDirty-driven: any edit arms it, while handleResetAllData
      // (Clear Form) re-baselines the form (reset() → isDirty: false) so a
      // blank form never triggers a false warning — and any edit after it
      // immediately re-arms the blocker.
      Swal.fire({
        title: 'Unsaved Changes',
        text: 'Do you want to save your changes before leaving?',
        icon: 'warning',
        showDenyButton: true,
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        showCancelButton: true,
        confirmButtonText: 'Save',
        denyButtonText: "Don't save",
        cancelButtonText: 'Stay',
      }).then(async (result) => {
        if (result.isConfirmed) {
          // Phase 6C (Task 1) — MS Word–STYLE Save semantics inside the
          // "Unsaved Changes" SwAl:
          //   • EXISTING saved resume (resumeId session open) → the unit is
          //     overwritten IN PLACE (PUT /api/vault/resumes/{resumeId}) on
          //     click with NO filename prompt, and the session is marked
          //     clean (the hook stamps the saved snapshot);
          //   • NEW / unsaved resume (no resumeId) → Save-As behaviour: a
          //     unique filename is prompted, a new atomic unit is created
          //     (POST), its resumeId + title bind to the active session and
          //     it is marked clean.
          // Success → the blocked navigation proceeds cleanly. Not signed in /
          // save failed / cancelled prompt → STAY put (the hook's toast
          // explains why).
          const blockerValues = methods.getValues() || {}
          const hasOpenFile = Boolean(getActiveResume()?.resumeId)
          const { saved } = await saveResume({
            resumeData: blockerValues,
            template: selectedTemplate,
            profileImage: typeof blockerValues.imageUrl === 'string' ? blockerValues.imageUrl : '',
            sectionOrder: deriveSectionOrder(blockerValues),
            mode: hasOpenFile ? 'save' : 'save-as',
            skipLabelPrompt: hasOpenFile,
          })
          if (saved) {
            blocker.proceed()
          } else {
            blocker.reset()
          }
        } else if (result.isDenied) {
          blocker.proceed(); // don't save — navigate
        } else if (result.dismiss === Swal.DismissReason.cancel) {
          blocker.reset(); // dont go anywhere
        }
      });
    }
  }, [blocker, saveResume, methods, selectedTemplate]);

  // FINAL v2.1 — the route-aware "Load previous progress?" load gate is GONE:
  // no startup SweetAlert, no silent cache restore. A plain /edit_resume
  // arrival (Path B — Home, any other route, refreshes) hydrates BLANK via
  // getCachedData; saved resumes load exclusively from Master Vault → Resume
  // Storage ("Load into Editor →"), and starting over is the Stepper's
  // Clear Form button. (The Karman Path-A + QuickCraft / saved-resume handoffs
  // hydrate directly through their own one-time storage channels — untouched.)


  // (The legacy register/handleSubmit/watch/errors/touchedFields/clearErrors
  // destructure was removed — every member was unused; `methods` itself is
  // consumed directly by the handlers, the DataContext and SaveToVaultButton.)

  const onSubmit = (EnteredData) => {
    setData(EnteredData)
    console.log("Final payload dispatched:", EnteredData)
  }

  // (location is hoisted to the top of the component — see the entry-gate
  // comment above — so getCachedData can read location.state for Path A.)
  const isViewForm = location.pathname.endsWith('/view_form')
  const navigate = useNavigate()

  // Karman-o-meter handoff: suggested skills arrive via router state.
  const suggestedSkills = Array.isArray(location.state?.suggestedSkills)
    ? location.state.suggestedSkills.filter((s) => typeof s === 'string' && s.trim() !== '')
    : []
  const [showSuggestedBanner, setShowSuggestedBanner] = useState(suggestedSkills.length > 0)
  const [bannerClosing, setBannerClosing] = useState(false)
  const bannerTimer = useRef(null)
  useEffect(() => () => clearTimeout(bannerTimer.current), [])
  const dismissSuggestedBanner = () => {
    setBannerClosing(true)
    clearTimeout(bannerTimer.current)
    bannerTimer.current = setTimeout(() => {
      setShowSuggestedBanner(false)
      setBannerClosing(false)
    }, 150)
  }

  // VECTOR-PDF — the lock + spinner state for every "Download PDF ↓" button
  // while the @react-pdf/renderer blob generates. The old isPrinting print
  // state, the triggerPrint window.print() pipeline and the pre-print
  // SweetAlert instruction modal are fully RETIRED: the exported PDF is a
  // TRUE vector text file generated in-memory (components/resume/resumePdf.js),
  // never a print-dialog raster. DataContext still serves `isPrinting: false`
  // so the on-screen preview consumers (Page/ImageContainer/Separator) keep
  // their existing contract untouched.
  const [pdfGenerating, setPdfGenerating] = useState(false)

  // VECTOR-PDF — "Download PDF ↓" (and the Stepper's "Save PDF ↓"): generates
  // the TRUE vector PDF in-memory via @react-pdf/renderer
  // (components/resume/resumePdf.js → ResumePdfDocument.jsx) and downloads
  // the blob immediately. NO window.print(), NO print dialog, NO @media print
  // capture, NO canvas rasterization, NO pre-print instruction modal. Every
  // existing guardrail is preserved: Guardrail 1 (Garud AI busy lock), the
  // allowClick spam guard, and the pending-Garud-entry validation gate.
  // Generation reads the LIVE form values (methods.getValues() is always the
  // latest state — never a stale watch() snapshot). The optional sectionOrder
  // rides along when the resume was loaded from a Vault unit (the persisted
  // deriveSectionOrder snapshot); otherwise ResumePdfDocument falls back to
  // its per-template canonical order. The /view_form action-bar button locks
  // + spins while pdfGenerating is true.
  const downloadResume = async () => {
    // Guardrail 1 + spam guard (FINAL v2.1) — locked while any per-entry Garud
    // AI enhancement is in flight; rapid repeated clicks are blocked with the
    // single throttled "Yo, calm down! Too many clicks!" toast.
    if (!allowClick('builder-pdf')) return
    if (garudAiBusy || pdfGenerating) return
    // Garud validation gate — block the PDF export while ANY Garud AI
    // generated entry is still 'pending' (explicit pending/accepted/rejected
    // statuses; review them in the 🦅 Garud popover or via Approve & Finalize).
    const pendingGarudEntries = collectPendingGarudEntries(methods.getValues());
    if (pendingGarudEntries.length > 0) {
      Swal.fire({
        icon: 'warning',
        title: '<strong>🦅 Garud review pending</strong>',
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        html: `${pendingGarudEntries.length} Garud-generated entr${pendingGarudEntries.length === 1 ? 'y is' : 'ies are'} still <b>pending review</b>.<br/>Export is blocked until every entry is explicitly <b>accepted</b> or <b>rejected</b>.<br/><br/>Open the 🦅 <b>Garud — The VyaparBot</b> popover to review them, or use <b>✓ Approve &amp; Finalize</b> to accept all.`,
        confirmButtonText: `<b>Got it!</b>`,
        confirmButtonColor: '#e11d48',
      });
      return;
    }

    const resumeValues = methods.getValues() || {}
    const template = selectedTemplate || 'classic'
    const firstName = String(resumeValues.firstname || '').trim() || 'VyaparDock'
    const lastName = String(resumeValues.lastname || '').trim() || 'Resume'
    setPdfGenerating(true)
    try {
      await downloadVectorResumePdf(
        resumeValues,
        template,
        Array.isArray(resumeValues.sectionOrder) ? resumeValues.sectionOrder : null,
        `${firstName}_${lastName}_Resume.pdf`,
      )
      toast.success('Vector PDF downloaded — selectable, ATS/Karman-ready text.')
    } catch (error) {
      toast.error('PDF generation failed — please try again.')
      console.error('[ResumePDF] generation failed:', error)
    } finally {
      setPdfGenerating(false)
    }
  };

  // /view_form top bar — closed-loop Re-Audit: serialize the live builder CV
  // and either score it instantly against the previous JD (AI Studio handoff
  // meta or the stored karman_results payload) or hand it to the auditor with
  // a focused, cleared JD box for a fresh comparison.
  const reAuditInKarman = async () => {
    // Always serialize the LATEST live form state via methods.getValues()
    // (never a stale watch() snapshot); [VERIFY] tags are stripped inside.
    const freshValues = methods.getValues();
    const serializedResume = serializeResumeToText(freshValues);
    const prebuiltLabel = `${freshValues.firstname || 'Builder'}_${freshValues.lastname || 'Resume'}_LiveDraft.txt`;

    // Previous JD: AI Studio handoff meta first, then the stored
    // karman_results payload (job_description / jobDescription both tolerated).
    let previousJd =
      typeof aiDraftMeta?.jobDescription === 'string'
        ? aiDraftMeta.jobDescription.trim()
        : '';
    if (!previousJd) {
      try {
        const stored = JSON.parse(sessionStorage.getItem('karman_results') || 'null');
        if (stored && typeof stored === 'object') {
          const candidate =
            typeof stored.job_description === 'string'
              ? stored.job_description
              : typeof stored.jobDescription === 'string'
                ? stored.jobDescription
                : '';
          previousJd = candidate.trim();
        }
      } catch {
        // sessionStorage unavailable or corrupt — treat as "no previous JD".
      }
    }
    const hasPreviousJd = previousJd !== '';

    const choice = await Swal.fire({
      title: '<strong>Re-Audit Your Enhanced CV</strong>',
      text: 'Test your updated resume against the previous Job Description or enter a new one?',
      icon: 'question',
      color: 'white',
      customClass: {
        popup: 'bg-moonwalker',
        title: 'font-[Freeman] !text-[43px]',
        htmlContainer: 'font-[Braah_One]'
      },
      showDenyButton: hasPreviousJd,
      showCancelButton: true,
      ...(hasPreviousJd
        ? {
          confirmButtonText: `<b>Use Previous JD (Instant Score)</b>`,
          denyButtonText: `<b>Enter a New JD</b>`,
        }
        : {
          confirmButtonText: `<b>Enter a New JD</b>`,
        }),
      cancelButtonText: `<b>Cancel</b>`,
    });

    // Option 2 (or the only option when no previous JD exists): hand the live
    // draft to /karman_o_meter with a focused, cleared JD textarea.
    if (choice.isDenied || (!hasPreviousJd && choice.isConfirmed)) {
      toast.info('Live CV draft loaded — paste your new Job Description to re-audit!');
      // Persist the handoff in sessionStorage too, so a refresh of
      // /karman_o_meter keeps the newly built CV loaded until the user
      // switches to PDF upload or completes an analysis.
      storePrebuiltResume({ text: serializedResume, label: prebuiltLabel });
      navigate('/karman_o_meter', {
        state: {
          prebuiltResumeText: serializedResume,
          prebuiltLabel,
          focusJd: true,
        },
      });
      return;
    }

    // Option 1: instant score against the previous JD (no PDF round-trip).
    if (!choice.isConfirmed || !hasPreviousJd) return;
    toast.info('Auditing your updated CV against the previous JD...');
    try {
      const formData = new FormData();
      formData.append('resume_text', serializedResume);
      formData.append('job_description', previousJd);
      formData.append('scoring_method', 'cosine');
      const response = await fetch(`${API_BASE_URL}/analyse`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Re-audit failed');
      // Same normalization + persistence contract as KarmanOMeter.analyseResume:
      // the results page hydrates from sessionStorage ('karman_results').
      const normalized = normalizeDiagnostic(data, { job_description: previousJd });
      persistResults(normalized);
      // Analysis completed via the builder — retire any stored live-draft
      // handoff so /karman_o_meter never resurrects a stale draft.
      clearStoredPrebuiltResume();
      navigate('/karman_o_meter/results');
    } catch (error) {
      toast.error(error.message || 'Re-audit failed — try entering a new JD instead.');
    }
  };

  // Phase 3 (Task 5) — handleBackToQuickCraft was REMOVED together with the
  // redundant "← Back to QuickCraft" button (the builder's own "← Edit Form
  // Data" + the navbar QuickCraft link cover the return path).

  const completeFormValidation = async () => {
    const fieldsToValidate = [
      'firstname', 'lastname', 'phone', 'email',
      'education', 'experiences', 'projects',
      'technicalskills', 'responsibilities', 'achievementsandcertifications'
    ];

    await methods.trigger(fieldsToValidate);// complete trigger

    const activeErrors = methods.formState.errors;// find errors

    const personalValidationFields = ['firstname', 'lastname', 'phone', 'email']// Check this whenever you create a new field

    const dataKeyToPageName = {
      'firstname': 'Personal Details',
      'lastname': 'Personal Details',
      'phone': 'Personal Details',
      'email': 'Personal Details',
      'education': 'Education',
      'experiences': 'Professional Experience',
      'projects': 'Projects',
      'technicalskills': 'Technical Skills',
      'responsibilities': 'Positions of Responsibility',
      'achievementsandcertifications': 'Achievements and Certifications'
    };

    const brokenPages = new Set(); // Set data structure to prevent duplicates like multiple errors in personal details

    fieldsToValidate.forEach(key => {
      // Standard React Hook Form validation errors registered by the DOM
      console.log('key', key)
      if (activeErrors && activeErrors[key]) {
        const pageName = dataKeyToPageName[key];
        if (pageName) brokenPages.add(pageName);
      }

      // Deep Content check for un-rendered, blank, or ghost array data entries
      const rawValue = methods.getValues(key);
      console.log('rawValue payload:', rawValue)
      if (Array.isArray(rawValue)) { //checks whether the rawValue is an array or not, using Array object in javascript
        rawValue.forEach(item => {
          if (item && typeof item === 'object') {

            if (key === 'education') {
              // Mirrors Education.jsx field rules: studyboard is OPTIONAL (bachelors
              // degrees have no board), and endDate/cgpa are only required while the
              // entry is NOT marked isCurrent (the effect stores "Present" + skips CGPA).
              const isOrgBlank = !item.organisation || (typeof item.organisation === 'string' && !item.organisation.trim());
              const isstDBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isDegreeBlank = !item.degree || (typeof item.degree === 'string' && !item.degree.trim());
              const isEndDateRequiredAndBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isCgpaRequiredAndBlank = !item.isCurrent && (!item.cgpa || (typeof item.cgpa === 'string' && !item.cgpa.trim()));

              if (isOrgBlank || isstDBlank || isDegreeBlank || isEndDateRequiredAndBlank || isCgpaRequiredAndBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'experiences') {
              const isJobTitleBlank = !item.jobtitle || (typeof item.jobtitle === 'string' && !item.jobtitle.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isJobStateBlank = !item.jobstate || (typeof item.jobstate === 'string' && !item.jobstate.trim());
              const isEmployerBlank = !item.employer || (typeof item.employer === 'string' && !item.employer.trim());
              // endDate is optional while the entry is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isJobCityBlank = !item.jobcity || (typeof item.jobcity === 'string' && !item.jobcity.trim());
              const isJobDescBlank = !item.jobdescription || (typeof item.jobdescription === 'string' && !item.jobdescription.trim());

              if (isJobTitleBlank || isStartDateBlank || isJobStateBlank || isEmployerBlank || isEndDateBlank || isJobCityBlank || isJobDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'projects') {
              const isProjTitleBlank = !item.projecttitle || (typeof item.projecttitle === 'string' && !item.projecttitle.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              // endDate is optional while the project is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isProjDescBlank = !item.projectdescription || (typeof item.projectdescription === 'string' && !item.projectdescription.trim());
              const isSkillStackEmpty = !item.skillstack || item.skillstack.length === 0;

              if (isProjTitleBlank || isStartDateBlank || isEndDateBlank || isProjDescBlank || isSkillStackEmpty) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'technicalskills') {
              const isCategoryBlank = !item.category || (typeof item.category === 'string' && !item.category.trim());
              const isSkillListEmpty = !item.skillList || item.skillList.length === 0;
              if (isCategoryBlank || isSkillListEmpty) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'responsibilities') {
              // Phase 1 — strict ISO date contract: both POR dates are MANDATORY
              // (endDate exempt only while isCurrent / "Present") and must be
              // strict YYYY-MM-DD; blank OR malformed entries block finalization.
              const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
              const isPositionBlank = !item.position || (typeof item.position === 'string' && !item.position.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isStartDateMalformed = !isStartDateBlank && !ISO_DATE.test(String(item.startDate).trim());
              const isOrganisationBlank = !item.organisation || (typeof item.organisation === 'string' && !item.organisation.trim());
              // endDate is optional while the entry is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isEndDateMalformed = !item.isCurrent && item.endDate !== 'Present' && !!item.endDate && !ISO_DATE.test(String(item.endDate).trim());
              const isPosDescBlank = !item.posdescription || (typeof item.posdescription === 'string' && !item.posdescription.trim());

              if (isPositionBlank || isStartDateBlank || isStartDateMalformed || isOrganisationBlank || isEndDateBlank || isEndDateMalformed || isPosDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'achievementsandcertifications') {
              const isAchTitleBlank = !item.achtitle || (typeof item.achtitle === 'string' && !item.achtitle.trim());
              const isAchDescBlank = !item.achdesc || (typeof item.achdesc === 'string' && !item.achdesc.trim());

              if (isAchTitleBlank || isAchDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

          }
        });
      }
      if (typeof rawValue === 'string') {
        if (personalValidationFields.indexOf(key) != -1) {
          const isPFFieldBlank = !rawValue || (typeof rawValue === 'string' && !rawValue.trim());
          if (isPFFieldBlank) {
            brokenPages.add(dataKeyToPageName[key])
          }
        }
      }
      console.log('brokenpages:', brokenPages)
    });

    const invalidPagesList = Array.from(brokenPages);

    if (invalidPagesList.length === 0) {
      return true;
    } else {
      return invalidPagesList;
    }
  };
  return (
    <DataContext.Provider value={{
      Data,
      setData,
      liveData,
      methods,
      onSubmit,
      currentIndex,
      setCurrentIndex,
      FORM_STEPS,
      totalSteps: FORM_STEPS.length,
      handleResetAllData,
      handleResetCurrentPage,
      isPrinting: false,
      downloadResume,
      completeFormValidation,
      selectedTemplate,
      setSelectedTemplate,
      draftHistory,
      setDraftHistory,
      pendingSkillGroups,
      setPendingSkillGroups: updatePendingSkillGroups
    }}>
      {/* Phase 4 — leak-free dark slate-teal backdrop. On desktop the shell
          is viewport-locked: 100vh minus the ~4.56rem <Navbar /> (5rem budget)
          with overflow hidden, so the page never extends downward and no
          gradient leaks below the fold — only the inner form body and the
          inner preview paper scroll. create-resume-shell keeps the A4 print
          reset in src/index.css intact. */}
      {/* On /view_form the shell switches to a natural document-scroll mode
          (min-h-screen + overflow-y-auto, no viewport lock) so the A4 sheet
          is never clipped top/bottom; all builder routes keep the original
          viewport-locked 50/50 workspace classes untouched. */}
      <div className={"create-resume-shell w-full box-border min-h-screen flex flex-col items-center bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] " + (isViewForm ? 'overflow-y-auto' : 'lg:min-h-0 lg:h-[calc(100vh-5rem)] lg:overflow-hidden')}>
        {/* Purification — the active saved-resume "file" header/badge:
            filename (title) + atomic resumeId session indicator + inline
            rename. Renders NOTHING when no saved resume is open, so blank /
            Karman / QuickCraft-proceed arrivals stay visually identical. */}
        <ActiveResumeBadge className='no-print mt-3' />
        {showSuggestedBanner && (
          <div className={"animate-share-menu no-print w-[92%] mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-amber-100 " + (bannerClosing ? 'opacity-0 scale-95 transition-all duration-150 ease-out' : '')}>
            <span className="font-[Braah_One] text-sm md:text-base">💡 Skills suggested by Karman-o-meter — add these to your resume:</span>
            {suggestedSkills.map((skill, i) => (
              <span key={`${skill}-${i}`} className="rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs md:text-sm font-semibold">{skill}</span>
            ))}
            <button
              type="button"
              onClick={dismissSuggestedBanner}
              aria-label="Dismiss suggested skills banner"
              className="ml-auto rounded-full border border-white/20 px-3 py-1 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
            >
              ✕ Dismiss
            </button>
          </div>
        )}
        {/* /view_form Top Action Bar — two tight centered rows above the A4
            sheet: all three actions unified in one centered row 1 (no wide
            dead gap between Edit and Re-Audit), the TemplateSwitcher centered
            on row 2 with tight vertical spacing. no-print keeps the whole bar
            out of the PDF export. */}
        {isViewForm && (
          <div className="no-print w-full max-w-[794px] mx-auto px-2 sm:px-0 pt-4 pb-2 flex flex-col gap-2.5">
            {/* Row 1: unified centered action row (consistent h-10 pill height) */}
            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              <button
                type="button"
                onClick={() => navigate('/edit_resume/personal_details')}
                className="inline-flex h-10 items-center rounded-full border border-white/20 bg-white/5 px-4 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
              >
                ← Edit Form Data
              </button>
              {/* Phase 3 (Task 5) — the redundant "← Back to QuickCraft"
                  button was removed from this action bar. */}
              <button
                type="button"
                onClick={reAuditInKarman}
                className="inline-flex h-10 items-center rounded-full border border-white/20 bg-white/5 px-4 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
              >
                🎯 Re-Audit in Karman-o-meter
              </button>
              {/* Guardrail 1 (FINAL v2.1) — aria-disabled (NOT HTML disabled)
                  while Garud AI processes, so spam clicks still register with
                  the click guard inside downloadResume. */}
              <button
                type="button"
                onClick={downloadResume}
                aria-disabled={garudAiBusy || pdfGenerating ? 'true' : undefined}
                title={
                  garudAiBusy
                    ? 'Wait for Garud AI to finish processing'
                    : pdfGenerating
                      ? 'Generating your vector PDF…'
                      : undefined
                }
                className={
                  "inline-flex h-10 items-center rounded-full border border-teal-400/50 bg-teal-500/25 px-4 text-xs md:text-sm font-bold text-teal-100 shadow-md shadow-teal-500/20 transition-all duration-200 ease-out hover:bg-teal-500/40 hover:text-white" +
                  (garudAiBusy || pdfGenerating ? ' cursor-not-allowed opacity-50 saturate-50' : '')
                }
              >
                {/* Phase 3 (Task 5) — renamed from "Save PDF ↓". VECTOR-PDF —
                    the inline spinner + lock ride pdfGenerating while the
                    @react-pdf/renderer blob generates. */}
                {pdfGenerating ? (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-100 border-t-transparent"
                      aria-hidden="true"
                    />
                    Generating…
                  </span>
                ) : (
                  'Download PDF ↓'
                )}
              </button>
              {/* Phase 3 (Task 5) — "💾 Save Resume to Vault" + "＋ New Save
                  in Vault" share ONE hook instance: both buttons lock with an
                  inline spinner while any save (especially the New Save POST)
                  is in flight. */}
              <ViewFormSaveActions />
              {/* Phase 5 (Task 4) — "Apply to Saved Job ▾": auto-highlights
                  the linked (appliedResumeId === active resumeId) or
                  highest-matching Vault Saved Job at the top ("Recommended:
                  [Role] @ [Company]"), then the remaining saved jobs (status
                  pills + Match %). Selecting a job opens applyUrl in a new
                  tab + the "Mark Applied" toast; the confirm PATCHes this
                  active resume's resumeId + title as the submitted-version
                  provenance. */}
              <ApplyToSavedJobDropdown
                resumeId={activeResume?.resumeId || ''}
                resumeTitle={activeResume?.title || ''}
              />
            </div>
            {/* Row 2: template switcher, centered on its own row */}
            <div className="flex items-center justify-center w-full">
              <TemplateSwitcher />
            </div>
          </div>
        )}
        {/* Balanced 50/50 viewport-locked workspace: the 7-step FormEntry
            (left half) alongside the live TemplateSwitcher + full-scale
            PagePreview (right half). flex-1 min-h-0 locks the row inside
            the shell height; only the inner form body & preview paper
            scroll. The resume-content-row class lets @media print flatten
            this flex row so the A4 sheet is never width-compressed. */}
        <div className="resume-content-row flex-1 min-h-0 w-full max-w-[1600px] mx-auto px-4 sm:px-6 pb-4 pt-2 flex flex-col lg:flex-row gap-5">
          {isViewForm ? (
            <FormEntry></FormEntry>
          ) : (
            <>
              <FormEntry></FormEntry>
              {/* Phase 6 (Task 3) — the contextual "Load from Saved Resumes"
                  quick-action sits directly ABOVE the live A4 paper (PagePreview
                  topSlot). It renders ONLY for Homepage Create Resume → Manual
                  Builder arrivals ({ source: 'home_create' }), hides the moment
                  the user types/modifies any field (isDirty) or loads one, and
                  hydrates the picked resumeId + JSON payload into the editor. */}
              <PagePreview
                topSlot={
                  showSavedResumePill ? (
                    <div className='relative mb-2 flex shrink-0 justify-center'>
                      <button
                        type='button'
                        onClick={() => setSavedResumePickerOpen((prev) => !prev)}
                        aria-expanded={savedResumePickerOpen}
                        className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-indigo-300/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-bold text-indigo-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/30 hover:text-white'
                      >
                        📂 Load from Saved Resumes {savedResumePickerOpen ? '▴' : '▾'}
                      </button>
                      {savedResumePickerOpen && (
                        <div className='animate-scale-in absolute top-full z-30 mt-1 w-72 max-w-[85vw] overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-md'>
                          {savedResumes.map((resume) => (
                            <button
                              key={String(resume?.id || resume?.title || resume?.label)}
                              type='button'
                              onClick={() => loadSavedResumeFromPicker(resume)}
                              className='flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10'
                            >
                              <span className='block truncate text-xs font-bold text-white'>
                                {resume?.title || resume?.label || 'Untitled resume'}
                              </span>
                              <span className='block text-[10px] text-white/45'>
                                Vault saved resume · {resume?.template || 'classic'} template
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null
                }
              />
            </>
          )}
        </div>
        {/* Floating Garud FAB + popover (fixed, out of flow — never pushes
            the layout down). Re-keyed on aiDraftMeta.active so it auto-opens
            exactly once on arrival from "Enhance using Garud" and resets to
            a closed orb after approve/reset. */}
        <AICopilotBar
          key={aiDraftMeta.active ? 'garud-active' : 'garud-idle'}
          methods={methods}
          aiDraftMeta={aiDraftMeta}
          setAiDraftMeta={setAiDraftMeta}
          draftHistory={draftHistory}
          setDraftHistory={setDraftHistory}
          pendingSkillGroups={pendingSkillGroups}
          setPendingSkillGroups={updatePendingSkillGroups}
          completeFormValidation={completeFormValidation}
          FORM_STEPS={FORM_STEPS}
          autoOpen={garudAutoOpen}
        />
      </div>
    </DataContext.Provider>
  )
}

export default CreateResume