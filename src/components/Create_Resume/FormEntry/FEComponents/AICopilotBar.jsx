import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../../../config'
import { readStoredResults } from '../../../Karman_o_meter/ROMContext'
import {
  countVerifyTokens,
  mergeSkillsIntoTechnicalSkills,
  normalizeAiDraft,
  normalizeSuggestedSkillGroups,
  stripVerifyMarkers,
  collectPendingGarudEntries,
  acceptAllGarudEntries,
  applyTagSanitization,
} from './aiDraftUtils'
import { sanitizeSkillTagList, capitalizeTag } from '../../utils/tagUtils'
import {
  consumeGarudStopToast,
  keepWaitingGarudRequest,
  startGarudTrackedRequest,
  stopActiveGarudRequest,
  useGarudRequestsActive,
  useGarudTelemetry,
} from '../../../../utils/garudRequests'
import { allowClick } from '../../../../utils/clickGuard'
// Phase 6 (Task 5) — the unified floating-button telemetry: the spinning
// ring around this orb, the live elapsed counter, the slow-network label and
// the Stop (■) abort control are driven by the GLOBAL Garud request store
// (identical contract to /quick_craft's FloatingGarudDock). Phase 6
// (Task 6) — the linked-list action history (cascade Undo/Redo + bubble
// deletion) renders INSIDE this drawer; the standalone header Undo button
// is gone.
import GarudActionHistory from '../../../common/GarudActionHistory'
import {
  GARUD_HISTORY_DEFAULT_LIMIT,
  createHistoryNode,
  useGarudHistory,
} from '../../../../utils/garudHistory'
// Phase 2 (Task 4) — the shared Garud notification inbox: every refine-entry
// contract warning (e.g. "The refined experiences text has 1 bullet(s)…")
// pushed by EnhanceWithGarudMenu / OneLineDescriptionBox lands here as an
// UNREAD drawer item instead of a blocking yellow toast.warn.
import {
  clearGarudNotifications,
  dismissGarudNotification,
  markGarudNotificationsRead,
  useGarudNotifications,
} from '../../../../utils/garudNotifications'

const NOTE_TONE_STYLES = {
  warn: 'border-amber-400/40 bg-amber-500/10 text-amber-100',
  info: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-100',
  success: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100',
}

// NOTE: the "Integrate missing JD keywords" quick chip was deliberately
// REMOVED — missing keywords/skills must be added by the user MANUALLY. Garud
// never creates, modifies or auto-inserts skills from missing keywords (the
// backend also enforces this deterministically in step6_resumeGenerator.py).
// Each chip carries its own full refinement instruction (the label is what
// the user sees; the instruction is what gets sent to /generate-resume-draft).
const QUICK_REFINEMENT_CHIPS = [
  {
    label: 'Quantify impact with metrics',
    instruction: 'Quantify impact with metrics',
  },
  {
    label: 'Make bullets sharper & concise',
    instruction: 'Make bullets sharper & concise',
  },
  {
    label: 'Elaborate & Simplify Jargon',
    instruction:
      'Elaborate on the existing CV bullets and translate complex technical jargon into clear, interviewer-friendly language. STRICTLY do not invent or add any new facts, metrics, outcomes, tools or skills — only rephrase, unpack and elaborate what is already present in the current draft.',
  },
]

// Phase 0 — bounded refinement stop rule: Garud stops iterating at 5 rounds
// so a draft can never churn endlessly; the user then approves & finalizes
// or edits fields directly.
const MAX_GARUD_ROUNDS = 5

// ---------------------------------------------------------------------------
// Garud FAB + Popover (🦅 Garud — The VyaparBot)
// Phase 4 converted the old top AICopilotBar banner — which pushed the whole
// builder layout down — into a floating bottom-right widget:
//   • FAB: fixed bottom-6 right-6 z-50 circular glassmorphic orb (print:hidden)
//     with a pulsing amber notification dot that stays lit ONLY while
//     unreviewed items exist (staged suggested skills in pendingSkillGroups
//     or any [VERIFY] markers in the live form) and auto-silences once
//     everything is reviewed, plus a hover tooltip.
//   • Popover: fixed bottom-24 right-6 z-50 glassmorphic card (animate-scale-in)
//     holding every original control — Draft v{N} badge, Undo / Previous
//     Version, the amber "Suggested Skill Additions (Review to Add)" staging
//     section (1-click ＋ Add / ✕ per skill, ＋ Add All / ✕ per semantic
//     category group, global Dismiss All — accepted skills merge cleanly into
//     technicalskills, zero [VERIFY] text on the CV), [VERIFY] transparency
//     notice (auto-swapped for a "✓ All suggestions reviewed" status),
//     quick-refinement chips, custom refinement prompt + Refine, and Approve
//     & Finalize. The ✕ minimizes the popover back into the corner orb
//     without losing state (the draft itself lives in react-hook-form /
//     localStorage, and open/minimize is internal).
// CreateResume mounts this component once (always) and re-keys it when
// aiDraftMeta.active flips, so the popover auto-opens exactly once on arrival
// from "Enhance using Garud" — no effects, lint-clean under react-hooks v7.
// ---------------------------------------------------------------------------
const AICopilotBar = ({
  methods,
  aiDraftMeta,
  setAiDraftMeta,
  draftHistory,
  setDraftHistory,
  pendingSkillGroups = [],
  setPendingSkillGroups,
  completeFormValidation,
  FORM_STEPS = [],
  autoOpen = false,
}) => {
  const navigate = useNavigate()
  // Route-aware auto-open gate: the popover opens on mount ONLY when the
  // parent flagged a Path-A arrival (a Garud draft handoff coming directly
  // from /karman-o-meter). Path-B arrivals (Home / other routes, refreshes)
  // keep it closed with a badge-only unread state — CreateResume re-keys this
  // component when aiDraftMeta.active flips, so the initializer runs exactly
  // at that moment with the current autoOpen value (no effects required).
  const [open, setOpen] = useState(() => Boolean(autoOpen))
  // Phase 2 (Task 4) — the shared notification inbox (refine-entry contract
  // warnings + any other Garud review notes) rides this drawer.
  const { items: garudNotes, unreadCount: garudUnread } = useGarudNotifications()

  // Opening the drawer marks every note read — the FAB badge silences while
  // the items themselves stay listed until explicitly dismissed (the clean
  // review-surface contract).
  const toggleDrawer = () => {
    if (!open) markGarudNotificationsRead()
    setOpen((v) => !v)
  }
  const [refining, setRefining] = useState(false)
  const [refineError, setRefineError] = useState(null)
  const [instruction, setInstruction] = useState('')
  // Guardrail 1 (FINAL v2.1) — Approve & Finalize stays locked while any
  // per-entry Garud AI enhancement (✨ Enhance with Garud / ✨ Enhance
  // One-Liner) is in flight (shared counter in utils/garudRequests.js).
  const garudAiBusy = useGarudRequestsActive()

  // Grounding context (raw resume text + JD) comes from the persisted
  // Karman-o-meter results in sessionStorage.
  const karman = useMemo(() => readStoredResults(), [])
  const resumeText =
    typeof karman?.extracted_resume_text === 'string' ? karman.extracted_resume_text : ''
  const jobDescription =
    typeof aiDraftMeta?.jobDescription === 'string' && aiDraftMeta.jobDescription
      ? aiDraftMeta.jobDescription
      : typeof karman?.job_description === 'string'
        ? karman.job_description
        : ''

  const warnings = Array.isArray(aiDraftMeta?.warnings) ? aiDraftMeta.warnings : []
  const version = Math.max(1, aiDraftMeta?.iteration || draftHistory.length || 1)
  // Phase 6 (Task 5) — global in-flight telemetry (null = idle): drives the
  // orb's progress ring, the status pill and the Stop (■) button.
  const garudTelemetry = useGarudTelemetry()
  const garudSlow = Boolean(garudTelemetry?.slow) && !garudTelemetry?.keepWaiting
  // Phase 6 (Task 6) — linked-list action history for the completed Garud
  // refinement actions (default 10 bubbles, 20-bubble premium ceiling).
  const garudHistory = useGarudHistory(GARUD_HISTORY_DEFAULT_LIMIT)

  // Bounded stop rule (Phase 0): refinement calls hard-stop at MAX_GARUD_ROUNDS;
  // a gentle diminishing-returns nudge appears once round 3 is reached.
  const roundsReached = version >= MAX_GARUD_ROUNDS
  const showDiminishingTip = !roundsReached && version >= 3

  // Live form snapshot — the parent CreateResume subscribes via its own
  // methods.watch() (liveData), so this re-evaluates on every keystroke and
  // [VERIFY] detection stays live without a local subscription.
  const liveValues = methods.watch()
  const verifyCount = countVerifyTokens(liveValues)

  // Garud entry review gate — every AI generated entry carries an explicit
  // aiStatus ('pending' | 'accepted' | 'rejected'); submission & export stay
  // blocked (Stepper.handleFinalSubmit / CreateResume.downloadResume) until
  // zero entries are pending. The list below powers the review section.
  const pendingEntries = collectPendingGarudEntries(liveValues)

  // Staged suggested-skill review pool (backend suggested_skill_groups) —
  // semantically categorized, amber-highlighted, and NEVER on the CV until
  // the user explicitly accepts a skill here.
  const groups = useMemo(() => normalizeSuggestedSkillGroups(pendingSkillGroups), [pendingSkillGroups])
  const pendingCount = groups.reduce((acc, group) => acc + group.skills.length, 0)

  // Dynamic review gate: the amber notification ping on the 🦅 orb and the
  // warning banner stay lit ONLY while unreviewed items exist — staged skill
  // suggestions, any [VERIFY] marker remaining in the live form, or any Garud
  // entry still pending review. Once everything is accepted/dismissed and the
  // CV is clean, Garud silences its ping automatically and shows the subtle
  // "✓ All suggestions reviewed" status.
  const hasPendingReviews = pendingCount > 0 || verifyCount > 0 || pendingEntries.length > 0

  // ---- Garud entry review handlers (explicit accept/reject per entry) ----
  const acceptGarudEntry = (section, index) => {
    methods.setValue(`${section}.${index}.aiStatus`, 'accepted', { shouldDirty: true })
    toast.success('Garud entry accepted 🦅')
  }

  // Rejecting an entry removes it from the form entirely (it never reaches
  // the CV, the serialized re-audit text or the exported PDF).
  const rejectGarudEntry = (section, index) => {
    const current = methods.getValues()
    const list = Array.isArray(current[section]) ? [...current[section]] : []
    list.splice(index, 1)
    methods.setValue(section, list, { shouldDirty: true })
    toast.info('Garud entry rejected & removed.')
  }

  const acceptAllGarud = () => {
    const finalized = acceptAllGarudEntries(methods.getValues())
    methods.reset(finalized, { keepIsSubmitted: false })
    toast.success('All Garud entries accepted 🦅')
  }

  const updatePending = (nextGroups) => {
    if (typeof setPendingSkillGroups === 'function') setPendingSkillGroups(nextGroups)
  }

  // (FINAL v2.1 — the persistDraft localStorage cache mirror is RETIRED: the
  // browser progress cache is gone and resumes persist in the MongoDB Master
  // Vault, so entry reviews/refinements no longer write local storage.)

  // Accept a staged skill: merge it cleanly into the matching semantic
  // category inside the LIVE technicalskills (case-insensitive dedupe; the
  // category is created when absent — zero [VERIFY] text on the CV), refresh
  // the <Page /> preview instantly, drop it from the staging pool and toast.
  const acceptSkills = (category, skills, toastLabel) => {
    const current = methods.getValues()
    const updatedSkills = mergeSkillsIntoTechnicalSkills(current.technicalskills, category, skills)
    methods.setValue('technicalskills', updatedSkills, { shouldDirty: true })
    updatePending(
      groups
        .map((group) =>
          group.category === category
            ? {
                ...group,
                skills: group.skills.filter(
                  (skill) => !skills.some((s) => s.toLowerCase() === skill.toLowerCase())
                ),
              }
            : group
        )
        .filter((group) => group.skills.length > 0)
    )
    toast.success(toastLabel)
  }

  const acceptSkill = (category, skill) =>
    acceptSkills(category, [skill], `Added ${skill} to ${category}`)

  const acceptGroup = (category) => {
    const group = groups.find((g) => g.category === category)
    if (!group || group.skills.length === 0) return
    acceptSkills(
      category,
      group.skills,
      `Added ${group.skills.length} skill${group.skills.length > 1 ? 's' : ''} to ${category}`
    )
  }

  // Dismiss a staged skill (or whole group / everything) — removes it from
  // the staging pool WITHOUT ever touching the CV.
  const dismissSkill = (category, skill) => {
    updatePending(
      groups
        .map((group) =>
          group.category === category
            ? { ...group, skills: group.skills.filter((s) => s !== skill) }
            : group
        )
        .filter((group) => group.skills.length > 0)
    )
  }

  const dismissGroup = (category) => {
    updatePending(groups.filter((group) => group.category !== category))
  }

  const dismissAllPending = () => updatePending([])

  // Universal "Add All Skills & Categories" — batch-adds EVERY staged
  // category + skill in one click. Every tag runs through
  // sanitizeSkillTagList (splits compound/invalid tags against the validation
  // regex) and capitalizeTag (canonical industry casing first, then
  // first-letter fallback), while mergeSkillsIntoTechnicalSkills enforces the
  // existing category/tag rules (case-insensitive dedupe against EVERY
  // category, matching semantic category reuse, clean category creation when
  // absent). The whole pool is then marked reviewed.
  const addAllSuggestedSkills = () => {
    if (groups.length === 0) return
    const current = methods.getValues()
    const countSkills = (techSkills) =>
      (Array.isArray(techSkills) ? techSkills : []).reduce(
        (acc, category) =>
          acc + (Array.isArray(category?.skillList) ? category.skillList.length : 0),
        0
      )
    const beforeCount = countSkills(current.technicalskills)
    let updated = current.technicalskills
    let addedCategories = 0
    groups.forEach((group) => {
      // sanitizeSkillTagList already capitalizes every fragment via
      // capitalizeTag; the explicit .map(capitalizeTag) keeps the canonical
      // rules obvious and is idempotent on already-canonical tags.
      const sanitized = sanitizeSkillTagList(group.skills).map(capitalizeTag)
      if (sanitized.length === 0) return
      const hadCategory = (Array.isArray(updated) ? updated : []).some(
        (category) =>
          String(category?.category || '').trim().toLowerCase() ===
          String(group.category || '').trim().toLowerCase()
      )
      updated = mergeSkillsIntoTechnicalSkills(updated, group.category, sanitized)
      if (!hadCategory) addedCategories += 1
    })
    const addedCount = countSkills(updated) - beforeCount
    methods.setValue('technicalskills', updated, { shouldDirty: true })
    // Every staged suggestion has now been explicitly reviewed (added).
    updatePending([])
    if (addedCount > 0) {
      toast.success(
        `Added all ${addedCount} suggested skill${addedCount > 1 ? 's' : ''} across ${
          addedCategories
        } new categor${addedCategories === 1 ? 'y' : 'ies'} 🦅`
      )
    } else {
      toast.info('All suggested skills were already in your CV — staging pool cleared.')
    }
  }

  // Iterative refinement — POST /generate-resume-draft with the current form
  // snapshot as `current_draft` plus the natural-language instruction.
  const handleRefine = async (preset) => {
    if (roundsReached) return // hard stop — no further refinement calls at the cap
    const refinementInstruction = (typeof preset === 'string' ? preset : instruction).trim()
    if (!refinementInstruction || refining) return
    setRefineError(null)

    // Progressive state continuity: current_draft (methods.getValues()) is the
    // strict canonical base — resume_text is optional read-only background, so
    // refinement still works without a stored audit as long as a JD exists.
    if (!resumeText.trim() && !jobDescription.trim()) {
      setRefineError(
        'Garud needs your analyzed resume text to refine this draft — run a Karman-o-meter audit first. You can still edit manually or approve.'
      )
      return
    }

    // Phase 6 (Task 5) — CONCURRENT GUARD + global telemetry: while ANY Garud
    // request is in flight the tracked helper fires the yellow "Garud is
    // already working overtime!" warning and returns null — abort before any
    // local state change. The in-flight status (ring / elapsed counter /
    // slow-network label / Stop ■) rides the unified floating Garud button.
    const tracked = startGarudTrackedRequest(
      GENERATE_RESUME_DRAFT_ENDPOINT,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_text: resumeText,
          job_description: jobDescription,
          current_draft: methods.getValues(),
          refinement_instruction: refinementInstruction,
        }),
      },
      'Refining your CV draft…'
    )
    if (!tracked) return
    setRefining(true)
    try {
      const response = await tracked.promise
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || data?.error || 'AI refinement failed')
      }
      // Carry existing aiStatus review decisions ('accepted'/'rejected') over
      // by section+index so refinement turns never reset reviewed entries.
      const newDraft = normalizeAiDraft(data?.draft ?? data, methods.getValues())
      // Push the current form snapshot onto the version stack, then swap in
      // the refined draft and persist it.
      const snapshot = methods.getValues()
      setDraftHistory((prev) => [...prev, snapshot])
      // Phase 6 (Task 6) — the completed refinement becomes ONE doubly-linked
      // history node (beforeState = the pre-refinement form values,
      // afterState = the refined draft) rendered as a cascade-undoable
      // bubble inside this drawer.
      garudHistory.append(
        createHistoryNode({
          label: refinementInstruction,
          beforeState: snapshot,
          afterState: newDraft,
        })
      )
      methods.reset(newDraft)
      setAiDraftMeta((prev) => ({
        ...prev,
        iteration: Math.max(1, prev?.iteration || 1) + 1,
        warnings: Array.isArray(data?.warnings)
          ? data.warnings.filter((w) => typeof w === 'string')
          : prev?.warnings || [],
        jobDescription:
          typeof data?.job_description === 'string' && data.job_description
            ? data.job_description
            : prev?.jobDescription || '',
      }))
      // Refresh the staged suggested-skill pool from the server's canonical
      // set (the backend already excludes skills present in current_draft,
      // including anything the user just accepted).
      if (data && Array.isArray(data.suggested_skill_groups)) {
        updatePending(data.suggested_skill_groups)
      }
      setInstruction('')
      toast.success('Garud refined your CV draft 🦅')
    } catch (error) {
      if (error?.isJdCancelled) {
        // Phase 6 (Task 5) — a floating-button Stop already toasted
        // "Garud analysis stopped"; only a non-Stop cancel gets its own toast.
        if (!consumeGarudStopToast()) {
          setRefineError('Garud refinement cancelled.')
        }
      } else {
        setRefineError(error?.message || 'Something went wrong while refining the draft.')
      }
    } finally {
      setRefining(false)
    }
  }

  // --- Phase 6 (Task 6) — cascade Undo / Redo / delete over the linked-list
  // action history (the standalone header Undo button is GONE — every bubble
  // in the drawer carries its own controls).
  const restoreHistoryState = (state) => {
    if (!state || typeof state !== 'object') return
    methods.reset(normalizeAiDraft(state))
  }
  const handleHistoryUndo = (index) => {
    const state = garudHistory.undoAt(index)
    restoreHistoryState(state)
    toast.info('Garud action undone')
  }
  const handleHistoryRedo = (index) => {
    const state = garudHistory.redoAt(index)
    restoreHistoryState(state)
    toast.success('Garud action re-applied')
  }
  const handleHistoryDelete = (index) => {
    const { state } = garudHistory.deleteAt(index)
    restoreHistoryState(state)
    toast.info('History bubble deleted')
  }

  // Maps the human-readable broken-page names returned by
  // completeFormValidation onto the stepper route slugs (FORM_STEPS).
  const BROKEN_PAGE_TO_STEP = {
    'Personal Details': 'personal_details',
    'Education': 'education',
    'Professional Experience': 'professional_experience',
    'Projects': 'projects',
    'Technical Skills': 'technical_skills',
    'Positions of Responsibility': 'positions_of_responsibility',
    'Achievements and Certifications': 'achievements_and_certifications',
  }

  // Approval gate — FIRST runs the full cross-step validation
  // (completeFormValidation triggers every field rule + the deep ghost-entry
  // scan). If ANY errors remain, finalization is BLOCKED: the house
  // "You think you smart, huh?" SweetAlert2 Easter egg fires, the broken
  // stepper pages are listed, and the UI navigates to the EARLIEST
  // (lowest-numbered) page containing an error (pages 3, 5 & 8 broken →
  // jump to page 3). Only a fully valid CV reaches the finalize flow below:
  // every still-pending Garud entry is marked 'accepted' (clearing the
  // submission/export gate), every [VERIFY] / (VERIFY) marker is stripped,
  // all existing skill tags are sanitized + capitalized, the clean CV is
  // persisted, the studio is deactivated, the popover collapses and the final
  // view/print page opens.
  const handleApprove = async () => {
    // Guardrail 1 + spam guard (FINAL v2.1) — locked while any per-entry Garud
    // AI enhancement is in flight; rapid repeated clicks are blocked with the
    // single throttled "Yo, calm down! Too many clicks!" toast.
    if (!allowClick('builder-finalize')) return
    if (garudAiBusy) return
    const brokenPages =
      typeof completeFormValidation === 'function' ? await completeFormValidation() : true

    if (Array.isArray(brokenPages) && brokenPages.length > 0) {
      // Determine the earliest (lowest-numbered) stepper page with errors.
      let earliestStep = null
      let earliestIndex = Number.POSITIVE_INFINITY
      brokenPages.forEach((page) => {
        const step = BROKEN_PAGE_TO_STEP[page]
        const stepIndex = FORM_STEPS.indexOf(step)
        if (stepIndex !== -1 && stepIndex < earliestIndex) {
          earliestIndex = stepIndex
          earliestStep = step
        }
      })

      await Swal.fire({
        icon: 'question',
        title: '<strong>You think you smart, huh?</strong>',
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        html: `Garud ran the full validation — incomplete pages remain: <b>${brokenPages.join(', ')}.</b><br/>Finalization is blocked until every step validates. Jumping you to the earliest error page.`,
        confirmButtonText: `<b>⟵ Fix the earliest error</b>`,
      })

      // Block finalization: the draft, version history and staging pool all
      // stay intact — collapse the popover and jump to the earliest error
      // page (the stepper syncs its index from the route).
      // Phase 2 (Task 4) — the drawer is EXPLICITLY closed (setOpen(false) →
      // the drawer unmounts) BEFORE any navigation fires.
      setOpen(false)
      if (earliestStep) navigate(`/edit_resume/${earliestStep}`)
      return
    }

    const acceptedValues = acceptAllGarudEntries(methods.getValues())
    const cleanedValues = applyTagSanitization(stripVerifyMarkers(acceptedValues))
    methods.reset(cleanedValues)
    try {
      sessionStorage.removeItem('vyapardock_ai_resume')
    } catch {
      // ignore
    }
    // Finalized CV — the staging pool has been fully reviewed.
    updatePending([])
    setAiDraftMeta((prev) => ({ ...prev, active: false }))
    setDraftHistory([])
    // Phase 6 (Task 6) — Approve & Finalize also clears the linked-list
    // action history (the finalized CV is the new baseline).
    garudHistory.clear()
    // Phase 2 (Task 4) — "Approve & Finalize" EXPLICITLY closes the floating
    // Garud drawer (setOpen(false) — the popover/drawer unmounts and its
    // notification inbox state is retained in the shared store) BEFORE the
    // navigation to the final view/print page fires.
    setOpen(false)
    toast.success('CV approved and finalized — review and export your PDF.')
    navigate('/edit_resume/view_form')
  }

  const chipCls =
    'rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/25 disabled:pointer-events-none disabled:opacity-50'

  return (
    <>
      {/* ---- Floating Garud trigger orb (bottom-right, never in flow) ---- */}
      <button
        type='button'
        onClick={toggleDrawer}
        aria-label='Garud — The VyaparBot'
        aria-expanded={open}
        title='Garud — The VyaparBot'
        className='no-print group fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 text-2xl shadow-2xl shadow-black/40 transition-all duration-200 ease-out hover:scale-105 active:scale-95 print:hidden'
      >
        {/* Phase 6 (Task 5) — in-flight progress ring (teal; amber once the
            slow-network state kicks in) — identical contract to /quick_craft's
            FloatingGarudDock orb. */}
        {garudTelemetry && (
          <span
            aria-hidden='true'
            className={
              'pointer-events-none absolute -inset-1.5 rounded-full border-2 border-t-transparent animate-spin ' +
              (garudSlow ? 'border-amber-300/80' : 'border-teal-300/70')
            }
          />
        )}
        <span aria-hidden='true'>🦅</span>
        {/* Phase 6 (Task 5) — Stop (■) abort badge ON the orb while any Garud
            request is in flight: aborts the active AbortController instantly
            and toasts "Garud analysis stopped". */}
        {garudTelemetry && (
          <span
            role='button'
            tabIndex={-1}
            aria-label='Stop Garud analysis'
            title='Stop Garud analysis'
            onClick={(event) => {
              event.stopPropagation()
              stopActiveGarudRequest()
            }}
            className='absolute -left-1 -top-1 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-rose-300/60 bg-rose-600 text-[9px] font-black text-white shadow-lg transition-transform hover:scale-110'
          >
            ■
          </span>
        )}
        {/* Pulsing notification dot — lit while unreviewed items exist
            (staged suggested skills, any [VERIFY] marker in the live form,
            pending Garud entries OR unread notification-inbox items — Phase
            2); Garud silences it automatically once everything is reviewed. */}
        {(hasPendingReviews || garudUnread > 0) && (
          <span className='pointer-events-none absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5' aria-hidden='true'>
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75' />
            <span className='relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-slate-950 bg-amber-400' />
          </span>
        )}
        {/* Hover tooltip */}
        <span
          role='tooltip'
          className='pointer-events-none absolute right-[4.25rem] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-100 opacity-0 shadow-xl backdrop-blur-md transition-opacity duration-200 ease-out group-hover:opacity-100'
        >
          Garud — The VyaparBot
        </span>
      </button>

      {/* ---- Phase 6 (Task 5) — in-flight status pill (live elapsed timer +
           slow-buffer state + Keep Waiting / ■ Stop) beside the orb — the
           ONLY status surface on /edit_resume, identical to /quick_craft. ---- */}
      {garudTelemetry && (
        <div
          role='status'
          aria-live='polite'
          className={
            'no-print fixed bottom-8 right-24 z-50 flex max-w-[62vw] flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 shadow-2xl shadow-black/50 backdrop-blur-md print:hidden sm:max-w-xs ' +
            (garudSlow ? 'border-amber-400/50 bg-slate-900/95' : 'border-teal-400/40 bg-slate-900/95')
          }
        >
          <span className='flex items-center gap-2'>
            <span
              className={
                'h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 ' +
                (garudSlow ? 'border-amber-200/40 border-t-amber-200' : 'border-teal-200/40 border-t-teal-200')
              }
            />
            <span className={'text-[11px] font-bold md:text-xs ' + (garudSlow ? 'text-amber-100' : 'text-teal-100')}>
              {garudSlow
                ? `Slow network detected — retrying with Garud (${garudTelemetry.elapsed ?? 0}s)...`
                : `${garudTelemetry.label || 'Garud is working…'} (${garudTelemetry.elapsed ?? 0}s)`}
            </span>
          </span>
          {garudSlow && (
            <span className='flex flex-wrap items-center gap-1.5'>
              <button
                type='button'
                onClick={keepWaitingGarudRequest}
                className='cursor-pointer rounded-full border border-amber-300/50 bg-amber-500/25 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition-all hover:bg-amber-500/40'
              >
                ⏳ Keep Waiting
              </button>
              <button
                type='button'
                onClick={stopActiveGarudRequest}
                className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
              >
                ■ Stop
              </button>
            </span>
          )}
        </div>
      )}

      {/* ---- Floating Garud popover panel ---- */}
      {open && (
        <div className='no-print animate-scale-in fixed bottom-24 right-6 z-50 flex max-h-[70vh] w-[92vw] max-w-md flex-col gap-3 overflow-y-auto no-scrollbar rounded-2xl border border-indigo-400/30 bg-slate-900/85 p-4 shadow-2xl shadow-black/50 backdrop-blur-md print:hidden'>
          {/* Header row: Garud badge, version counter, undo, minimize */}
          <div className='flex flex-wrap items-center gap-2'>
            <span className='animate-ai-glow inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-200'>
              🦅 Garud — The VyaparBot
            </span>
            <span className='inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200'>
              Draft v{version}
            </span>
            <div className='ml-auto flex items-center gap-2'>
              {/* Phase 6 (Task 6) — the standalone ↩ Undo button is REMOVED:
                  undo/redo are per-bubble cascade controls inside the Garud
                  Action History stack below. */}
              <button
                type='button'
                onClick={() => setOpen(false)}
                aria-label='Minimize Garud popover'
                className='rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/60 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white'
              >
                ✕
              </button>
            </div>
          </div>

          {/* ---- Phase 2 (Task 4) — Garud notification inbox: the refine-entry
               contract warnings (e.g. "The refined experiences text has 1
               bullet(s)…") + every other Garud review note land here as
               dismissible items instead of blocking yellow toast.warn popups.
               Opening the drawer already marked them read (badge silenced). ---- */}
          {garudNotes.length > 0 && (
            <div className='rounded-xl border border-white/10 bg-white/5 p-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-[11px] font-bold uppercase tracking-widest text-white/50'>
                  {`🔔 Garud Notes${garudUnread > 0 ? ` — ${garudUnread} new` : ` — ${garudNotes.length}`}`}
                </span>
                <button
                  type='button'
                  onClick={clearGarudNotifications}
                  className='cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold text-white/60 transition-all hover:bg-white/10 hover:text-white'
                >
                  ✕ Clear All
                </button>
              </div>
              <div className='mt-2 flex max-h-56 flex-col gap-1.5 overflow-y-auto no-scrollbar'>
                {garudNotes.map((note) => (
                  <div
                    key={note.id}
                    className={
                      'flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 ' +
                      (NOTE_TONE_STYLES[note.tone] || NOTE_TONE_STYLES.warn)
                    }
                  >
                    <span className='min-w-0 flex-1'>
                      <span className='block text-[11px] font-bold'>{note.title}</span>
                      {note.body && (
                        <span className='mt-0.5 block whitespace-pre-line text-[10px] leading-snug opacity-80'>
                          {note.body}
                        </span>
                      )}
                    </span>
                    <button
                      type='button'
                      onClick={() => dismissGarudNotification(note.id)}
                      aria-label={`Dismiss note: ${note.title}`}
                      className='shrink-0 cursor-pointer rounded-full border border-white/20 px-1.5 text-[10px] font-bold opacity-70 transition-all hover:opacity-100'
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---- Phase 6 (Task 6) — LINKED-LIST Garud action history INSIDE
               the drawer: every completed refinement action is a bubble with
               its own cascade Undo / Redo / delete controls (newest on top;
               undone bubbles dim + show Redo; intermediate deletions splice
               the chain gap-free). ---- */}
          <GarudActionHistory
            nodes={garudHistory.nodes}
            onUndo={handleHistoryUndo}
            onRedo={handleHistoryRedo}
            onDelete={handleHistoryDelete}
            emptyHint='Completed Garud refinements appear here as bubbles — each one carries its own Undo / Redo / delete controls.'
          />

          {/* Transparency & counterfeit warning banner — visible ONLY while
              unreviewed items exist; auto-silenced with a subtle green
              "all reviewed" status once the pool is empty and no [VERIFY]
              markers remain in the live form. */}
          {hasPendingReviews ? (
            <div className='rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100 md:text-[13px]'>
              ⚠️{' '}
              <span className='font-semibold'>
                Garud drafted this from your uploaded resume &amp; target JD. Please review{' '}
              </span>
              <span className='rounded border border-amber-300/50 bg-amber-400/20 px-1 font-bold text-amber-200'>
                [VERIFY]
              </span>
              <span className='font-semibold'>
                {' '}tags and the suggested skills below, and confirm all dates, metrics, and skills
                are truthful before exporting.
              </span>
            </div>
          ) : (
            <div className='rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-200 md:text-[13px]'>
              ✓ All suggestions reviewed — your CV is clean and ready to export.
            </div>
          )}

          {/* ---- Garud Entry Review — explicit pending/accepted/rejected gate ----
               Submission (Stepper) & PDF export (CreateResume.downloadResume)
               stay blocked until zero entries are 'pending'. ✓ Accept marks the
               entry 'accepted'; ✕ Reject removes it from the CV entirely. */}
          {pendingEntries.length > 0 && (
            <div className='rounded-xl border border-teal-400/40 bg-teal-500/10 p-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-[11px] font-bold uppercase tracking-widest text-teal-200'>
                  🦅 Garud Entry Review — {pendingEntries.length} pending
                </span>
                <button
                  type='button'
                  onClick={acceptAllGarud}
                  className='rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/35'
                >
                  ✓ Accept All
                </button>
              </div>
              <div className='mt-2 flex max-h-56 flex-col gap-1.5 overflow-y-auto no-scrollbar'>
                {pendingEntries.map((entry) => (
                  <div
                    key={`${entry.section}-${entry.index}`}
                    className='flex items-center justify-between gap-2 rounded-lg border border-teal-400/25 bg-slate-950/40 px-2.5 py-1.5'
                  >
                    <span className='min-w-0 flex-1'>
                      <span className='block truncate text-[12px] font-semibold text-teal-100' title={entry.title}>
                        {entry.title}
                      </span>
                      <span className='block text-[10px] uppercase tracking-wider text-white/45'>
                        {entry.sectionLabel} · entry {entry.index + 1}
                      </span>
                    </span>
                    <span className='flex shrink-0 items-center gap-1.5'>
                      <button
                        type='button'
                        onClick={() => acceptGarudEntry(entry.section, entry.index)}
                        aria-label={`Accept ${entry.title}`}
                        className='rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 transition-all duration-200 ease-out hover:bg-emerald-500/35'
                      >
                        ✓ Accept
                      </button>
                      <button
                        type='button'
                        onClick={() => rejectGarudEntry(entry.section, entry.index)}
                        aria-label={`Reject ${entry.title}`}
                        className='rounded-full border border-rose-400/50 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200 transition-all duration-200 ease-out hover:bg-rose-500/30'
                      >
                        ✕ Reject
                      </button>
                    </span>
                  </div>
                ))}
              </div>
              <p className='mt-2 text-[10px] font-semibold text-teal-100/70'>
                Submission &amp; export stay blocked until zero entries are pending.
              </p>
            </div>
          )}

          {/* ---- Staged suggested-skill additions (review pool — not on CV yet) ---- */}
          {groups.length > 0 && (
            <div className='rounded-xl border border-amber-400/50 bg-amber-500/10 p-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-[11px] font-bold uppercase tracking-widest text-amber-200'>
                  💡 Suggested Skill Additions (Review to Add) — {pendingCount}
                </span>
                <div className='flex items-center gap-1.5'>
                  {/* Universal batch action: adds EVERY staged category + skill
                      in one click (tags sanitized + canonically capitalized,
                      existing category/tag dedupe rules respected). */}
                  <button
                    type='button'
                    onClick={addAllSuggestedSkills}
                    aria-label='Add all suggested skills and categories to the CV'
                    className='rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/35'
                  >
                    ＋ Add All Skills &amp; Categories
                  </button>
                  <button
                    type='button'
                    onClick={dismissAllPending}
                    className='rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-amber-500/25'
                  >
                    ✕ Dismiss All
                  </button>
                </div>
              </div>
              <div className='mt-2 flex flex-col gap-2.5'>
                {groups.map((group) => (
                  <div
                    key={group.category}
                    className='rounded-lg border border-amber-400/30 bg-slate-950/40 p-2.5'
                  >
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <span className='text-[11px] font-semibold uppercase tracking-wider text-amber-100/90'>
                        {group.category}
                      </span>
                      <div className='flex items-center gap-1.5'>
                        <button
                          type='button'
                          onClick={() => acceptGroup(group.category)}
                          className='rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/35'
                        >
                          ＋ Add All
                        </button>
                        <button
                          type='button'
                          onClick={() => dismissGroup(group.category)}
                          aria-label={`Dismiss all ${group.category} suggestions`}
                          className='rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/60 transition-all duration-200 ease-out hover:bg-white/15 hover:text-white'
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <div className='mt-1.5 flex flex-wrap gap-1.5'>
                      {group.skills.map((skill) => (
                        <span
                          key={skill}
                          className='inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200'
                        >
                          {skill}
                          <button
                            type='button'
                            onClick={() => acceptSkill(group.category, skill)}
                            aria-label={`Add ${skill} to ${group.category}`}
                            className='ml-0.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-1.5 text-[10px] font-bold text-emerald-200 transition-all duration-200 ease-out hover:bg-emerald-500/35'
                          >
                            ＋ Add
                          </button>
                          <button
                            type='button'
                            onClick={() => dismissSkill(group.category, skill)}
                            aria-label={`Dismiss ${skill}`}
                            className='rounded-full border border-white/15 bg-white/5 px-1.5 text-[10px] font-bold text-white/60 transition-all duration-200 ease-out hover:bg-white/15 hover:text-white'
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Backend warnings in a collapsible details strip */}
          {warnings.length > 0 && (
            <details className='group rounded-xl border border-white/10 bg-white/5 px-3.5 py-2'>
              <summary className='cursor-pointer select-none text-[11px] font-semibold uppercase tracking-widest text-white/50 group-open:text-amber-200'>
                ⚠ {warnings.length} AI warning{warnings.length > 1 ? 's' : ''} — tap to review
              </summary>
              <div className='mt-2 flex flex-wrap gap-1.5'>
                {warnings.map((warning, i) => (
                  <span
                    key={`${warning}-${i}`}
                    className='animate-pill-pop rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100'
                  >
                    {warning}
                  </span>
                ))}
              </div>
            </details>
          )}

          {/* Iterative refinement prompt + quick chips */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleRefine()
            }}
            className='flex flex-col gap-2'
          >
            <div className='flex flex-col gap-2 sm:flex-row'>
              <input
                type='text'
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                disabled={roundsReached || refining}
                placeholder={roundsReached
                  ? 'Refinement rounds complete — approve & finalize or edit fields directly.'
                  : "Tell Garud what to refine (e.g., 'Quantify project impact' or 'Emphasize SQL')..."}
                className='flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-xs text-white outline-none transition-all duration-200 placeholder:text-white/35 focus:border-indigo-400/60 focus:bg-slate-950/80 disabled:opacity-50 md:text-[13px]'
              />
              <button
                type='submit'
                disabled={roundsReached || refining || !instruction.trim()}
                className='inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/25 px-5 py-2 text-xs font-bold uppercase tracking-wider text-indigo-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/35 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 md:text-[13px]'
              >
                {refining ? (
                  <>
                    <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200/40 border-t-indigo-200' />
                    Refining…
                  </>
                ) : (
                  '✨ Refine'
                )}
              </button>
            </div>
            <div className='flex flex-wrap gap-1.5'>
              {QUICK_REFINEMENT_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type='button'
                  onClick={() => handleRefine(chip.instruction)}
                  disabled={roundsReached || refining}
                  className={chipCls}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            {/* Phase 0 — bounded stop rule messaging */}
            {roundsReached && (
              <p className='rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 md:text-xs'>
                ✓ Draft converged (5/5 refinement rounds reached). Approve & Finalize or edit fields directly.
              </p>
            )}
            {showDiminishingTip && (
              <p className='rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 md:text-xs'>
                💡 Tip: Your CV is well-aligned—review [VERIFY] items and click Approve & Finalize.
              </p>
            )}
            {refineError && (
              <p className='rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200 md:text-xs'>
                ⚠️ {refineError}
              </p>
            )}
          </form>

          {/* Approval gate — Guardrail 1 (FINAL v2.1): aria-disabled (NOT HTML
              disabled) while Garud AI processes, so spam clicks still register
              with the click guard inside handleApprove. */}
          <button
            type='button'
            onClick={handleApprove}
            aria-disabled={garudAiBusy ? 'true' : undefined}
            title={garudAiBusy ? 'Wait for Garud AI to finish processing' : undefined}
            className={
              'w-full rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/30 hover:shadow-md active:scale-[0.98]' +
              (garudAiBusy ? ' cursor-not-allowed opacity-50 saturate-50' : '')
            }
          >
            ✓ Approve &amp; Finalize
          </button>
        </div>
      )}
    </>
  )
}

export default AICopilotBar