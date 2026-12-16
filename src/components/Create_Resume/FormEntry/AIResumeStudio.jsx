import React, { useContext, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import { DataContext } from '../DataContext'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../../config'
import { readStoredResults } from '../../Karman_o_meter/ROMContext'
import { normalizeAiDraft, stripVerifyMarkers } from './FEComponents/aiDraftUtils'
import Page from '../PagePreview/PageComponent/Page'
import TemplateSwitcher from '../PagePreview/TemplateSwitcher'

// ---------------------------------------------------------------------------
// AIResumeStudio — the dedicated, distraction-free 2-pane AI Resume Studio
// workspace rendered in place of the narrow 7-step FormEntry whenever
// studioMode === 'ai' in CreateResume.jsx. Owns:
//   LEFT  (w-full lg:w-[48%]): transparency & [VERIFY] notice, Draft v{N}
//           badge + Undo (draftHistory), iterative refinement prompt + quick
//           chips (POST /generate-resume-draft), the Inline Quick-Edit
//           Inspector (accordion cards bound to methods.register / setValue
//           with amber [VERIFY] badges), and the Approve & Finalize / Save
//           PDF action bar.
//   RIGHT (w-full lg:w-[52%]): live TemplateSwitcher + full-scale interactive
//           <Page /> preview that updates in real time as the AI refines or
//           the user edits inline (every mutation flows through
//           methods.reset / setValue → methods.watch()).
// The whole workspace shares the single react-hook-form instance exposed via
// DataContext, so switching between "AI Studio" and "Step-by-Step Form"
// never loses form state.
// ---------------------------------------------------------------------------

const QUICK_REFINEMENT_CHIPS = [
  'Quantify impact with metrics',
  'Integrate missing JD keywords',
  'Make bullets sharper & concise',
  'Tailor summary & role title',
]

const PERSONAL_FIELDS = [
  ['firstname', 'First Name'],
  ['lastname', 'Last Name'],
  ['currRole', 'Current Role'],
  ['currOrg', 'Organisation'],
  ['phone', 'Phone'],
  ['altphone', 'Alt Phone'],
  ['email', 'Email'],
  ['github', 'GitHub'],
  ['linkedin', 'LinkedIn'],
  ['city', 'City'],
  ['state', 'State'],
  ['country', 'Country'],
  ['postalcode', 'Postal Code'],
]

const getPath = (obj, path) =>
  path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj)

const hasVerify = (value) =>
  typeof value === 'string' && value.includes('[VERIFY]')

// Recursively counts every [VERIFY]-tagged string inside a form value node.
const countVerifyIn = (nodes) => {
  if (nodes == null) return 0
  if (typeof nodes === 'string') return nodes.includes('[VERIFY]') ? 1 : 0
  if (Array.isArray(nodes)) return nodes.reduce((acc, n) => acc + countVerifyIn(n), 0)
  if (typeof nodes === 'object') {
    return Object.values(nodes).reduce((acc, n) => acc + countVerifyIn(n), 0)
  }
  return 0
}

const inputCls =
  'w-full rounded-lg border border-white/15 bg-slate-950/60 px-2.5 py-1.5 text-xs text-white outline-none transition-all duration-200 placeholder:text-white/30 focus:border-indigo-400/60 focus:bg-slate-950/80'

const VerifyBadge = () => (
  <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1 text-[9px] font-bold text-amber-300">
    VERIFY
  </span>
)

// Single registered text/textarea field with an inline [VERIFY] indicator.
const StudioField = ({ methods, values, name, label, as = 'input' }) => {
  const flagged = hasVerify(getPath(values, name))
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
        {label} {flagged && <VerifyBadge />}
      </span>
      {as === 'textarea' ? (
        <textarea rows={3} {...methods.register(name)} className={inputCls} />
      ) : (
        <input type="text" {...methods.register(name)} className={inputCls} />
      )}
    </label>
  )
}

// Comma-separated list editor for array fields (skillList / skillstack).
// The key includes the joined values so the input re-syncs whenever an AI
// refinement swaps the underlying draft via methods.reset().
const StudioListField = ({ methods, values, name, label }) => {
  const arr = getPath(values, name)
  const list = Array.isArray(arr) ? arr : []
  const flagged = list.some(hasVerify)
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
        {label} {flagged && <VerifyBadge />}
      </span>
      <input
        key={`${name}::${list.join('|')}`}
        type="text"
        defaultValue={list.join(', ')}
        onChange={(e) =>
          methods.setValue(
            name,
            e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
            { shouldDirty: true }
          )
        }
        className={inputCls}
      />
    </label>
  )
}

// Collapsible inspector accordion card with entry count + [VERIFY] tally.
const InspectorCard = ({ title, count, verifyCount, defaultOpen = false, children }) => (
  <details open={defaultOpen} className="group rounded-xl border border-white/10 bg-white/5">
    <summary className="flex cursor-pointer select-none items-center gap-2 px-3.5 py-2.5">
      <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">{title}</span>
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/60">
        {count} {count === 1 ? 'entry' : 'entries'}
      </span>
      {verifyCount > 0 && (
        <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
          ⚠ {verifyCount} [VERIFY]
        </span>
      )}
      <span className="ml-auto text-xs text-white/40 transition-transform group-open:rotate-90">▸</span>
    </summary>
    <div className="flex flex-col gap-2.5 border-t border-white/10 px-3.5 py-3">{children}</div>
  </details>
)

const EmptySectionHint = () => (
  <p className="text-[11px] italic text-white/40">
    No entries yet — refine with the AI bot above, or add them via "Step-by-Step Form" mode.
  </p>
)

const AIResumeStudio = ({ aiDraftMeta, setAiDraftMeta, draftHistory, setDraftHistory }) => {
  const navigate = useNavigate()
  const { methods, downloadResume } = useContext(DataContext)
  const [refining, setRefining] = useState(false)
  const [refineError, setRefineError] = useState(null)
  const [instruction, setInstruction] = useState('')

  // Grounding context (raw resume text + JD) comes from the persisted
  // Karman-o-meter results in sessionStorage — same source as AICopilotBar.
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
  const canUndo = draftHistory.length > 1

  // Live form snapshot — drives the [VERIFY] badges and every inspector input.
  const values = methods.watch()

  const persistDraft = (snapshotValues) => {
    try {
      localStorage.setItem('vyapardock_resume_cache', JSON.stringify(snapshotValues))
    } catch {
      // storage may be unavailable; ignore
    }
  }

  // Iterative refinement — POST /generate-resume-draft with the current form
  // snapshot as `current_draft` plus the natural-language instruction.
  const handleRefine = async (preset) => {
    const refinementInstruction = (typeof preset === 'string' ? preset : instruction).trim()
    if (!refinementInstruction || refining) return
    setRefineError(null)

    if (!resumeText.trim()) {
      setRefineError(
        'The extracted resume text is unavailable, so the AI bot cannot refine this draft. You can still edit inline or approve as-is.'
      )
      return
    }

    setRefining(true)
    try {
      const response = await fetch(GENERATE_RESUME_DRAFT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_text: resumeText,
          job_description: jobDescription,
          current_draft: methods.getValues(),
          refinement_instruction: refinementInstruction,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || data?.error || 'AI refinement failed')
      }
      const newDraft = normalizeAiDraft(data?.draft ?? data)
      // Push the current form snapshot onto the version stack, then swap in
      // the refined draft and persist it.
      const snapshot = methods.getValues()
      setDraftHistory((prev) => [...prev, snapshot])
      methods.reset(newDraft)
      persistDraft(newDraft)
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
      setInstruction('')
      toast.success('AI refined your CV draft')
    } catch (error) {
      setRefineError(error?.message || 'Something went wrong while refining the draft.')
    } finally {
      setRefining(false)
    }
  }

  // Undo — pop the prior snapshot off the version stack and restore it.
  const handleUndo = () => {
    if (!canUndo) return
    const snapshot = draftHistory[draftHistory.length - 1]
    const nextHistory = draftHistory.slice(0, -1)
    const cleanSnapshot = normalizeAiDraft(snapshot)
    setDraftHistory(nextHistory)
    methods.reset(cleanSnapshot)
    persistDraft(cleanSnapshot)
    setAiDraftMeta((prev) => ({ ...prev, iteration: Math.max(1, nextHistory.length) }))
    toast.info('Reverted to the previous draft version.')
  }

  // Approval gate — strip every [VERIFY] / (VERIFY) marker, persist the clean
  // CV, deactivate the studio and jump to the final view/print page.
  const handleApprove = () => {
    const cleanedValues = stripVerifyMarkers(methods.getValues())
    methods.reset(cleanedValues)
    persistDraft(cleanedValues)
    try {
      sessionStorage.removeItem('vyapardock_ai_resume')
    } catch {
      // ignore
    }
    setAiDraftMeta((prev) => ({ ...prev, active: false }))
    setDraftHistory([])
    toast.success('CV approved and finalized — review and export your PDF.')
    navigate('/create_resume/view_form')
  }

  const chipCls =
    'rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/25 disabled:pointer-events-none disabled:opacity-50'

  const technicalskills = Array.isArray(values?.technicalskills) ? values.technicalskills : []
  const experiences = Array.isArray(values?.experiences) ? values.experiences : []
  const projects = Array.isArray(values?.projects) ? values.projects : []
  const education = Array.isArray(values?.education) ? values.education : []
  const achievements = Array.isArray(values?.achievementsandcertifications)
    ? values.achievementsandcertifications
    : []
  const personalVerifyCount = PERSONAL_FIELDS.reduce(
    (acc, [name]) => acc + (hasVerify(getPath(values, name)) ? 1 : 0),
    0
  )

  return (
    <div className="studio-split flex w-full flex-col items-stretch gap-4 lg:min-h-0 lg:flex-row">
      {/* ---------------- LEFT PANE — refinement + inline inspector ---------------- */}
      <div className="no-print studio-pane-left flex w-full flex-col gap-3 rounded-2xl border border-indigo-400/25 bg-slate-900/70 p-4 shadow-xl shadow-black/30 backdrop-blur-md lg:max-h-[85vh] lg:w-[48%] lg:overflow-y-auto lg:no-scrollbar">
        {/* Transparency & counterfeit warning banner */}
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
          ⚠️ <span className="font-semibold">AI-drafted from your uploaded resume &amp; target JD.</span>{' '}
          Review every <span className="rounded border border-amber-300/50 bg-amber-400/20 px-1 font-bold text-amber-200">[VERIFY]</span>{' '}
          tag below and confirm all dates, metrics, and skills are truthful before exporting.
        </div>

        {/* Version row: studio badge, Draft v{N}, Undo */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="animate-ai-glow inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-200">
            🤖 AI Studio
          </span>
          <span className="inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
            Draft v{version}
          </span>
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="ml-auto rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/75 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40"
          >
            ↩ Undo / Previous Version
          </button>
        </div>

        {/* Backend warnings in a collapsible details strip */}
        {warnings.length > 0 && (
          <details className="group rounded-xl border border-white/10 bg-white/5 px-3.5 py-2">
            <summary className="cursor-pointer select-none text-[11px] font-semibold uppercase tracking-widest text-white/50 group-open:text-amber-200">
              ⚠ {warnings.length} AI warning{warnings.length > 1 ? 's' : ''} — tap to review
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {warnings.map((warning, i) => (
                <span
                  key={`${warning}-${i}`}
                  className="animate-pill-pop rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100"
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
          className="flex flex-col gap-2"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              disabled={refining}
              placeholder="Tell AI what to refine (e.g., 'Quantify project impact' or 'Emphasize SQL')..."
              className="flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-xs text-white outline-none transition-all duration-200 placeholder:text-white/35 focus:border-indigo-400/60 focus:bg-slate-950/80 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={refining || !instruction.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/25 px-5 py-2 text-xs font-bold uppercase tracking-wider text-indigo-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/35 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
            >
              {refining ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200/40 border-t-indigo-200" />
                  Refining…
                </>
              ) : (
                '✨ Refine'
              )}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REFINEMENT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleRefine(chip)}
                disabled={refining}
                className={chipCls}
              >
                {chip}
              </button>
            ))}
          </div>
          {refineError && (
            <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200">
              ⚠️ {refineError}
            </p>
          )}
        </form>

        {/* ------------- Inline Quick-Edit Inspector ------------- */}
        <div className="flex flex-col gap-2">
          <span className="px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
            ✏️ Inline Quick-Edit Inspector
          </span>

          <InspectorCard
            title="Header & Contact"
            count={PERSONAL_FIELDS.length}
            verifyCount={personalVerifyCount}
            defaultOpen
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PERSONAL_FIELDS.map(([name, label]) => (
                <StudioField
                  key={name}
                  methods={methods}
                  values={values}
                  name={name}
                  label={label}
                />
              ))}
            </div>
          </InspectorCard>

          <InspectorCard
            title="Skills"
            count={technicalskills.length}
            verifyCount={countVerifyIn(technicalskills)}
          >
            {technicalskills.length === 0 && <EmptySectionHint />}
            {technicalskills.map((tecSk, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
              >
                <StudioField
                  methods={methods}
                  values={values}
                  name={`technicalskills.${i}.category`}
                  label="Category"
                />
                <StudioListField
                  methods={methods}
                  values={values}
                  name={`technicalskills.${i}.skillList`}
                  label="Skills (comma separated)"
                />
              </div>
            ))}
          </InspectorCard>

          <InspectorCard
            title="Experience"
            count={experiences.length}
            verifyCount={countVerifyIn(experiences)}
          >
            {experiences.length === 0 && <EmptySectionHint />}
            {experiences.map((exp, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <StudioField methods={methods} values={values} name={`experiences.${i}.jobtitle`} label="Job Title" />
                  <StudioField methods={methods} values={values} name={`experiences.${i}.employer`} label="Employer" />
                  <StudioField methods={methods} values={values} name={`experiences.${i}.startDate`} label="Start Date" />
                  <StudioField methods={methods} values={values} name={`experiences.${i}.endDate`} label="End Date" />
                </div>
                <StudioField
                  methods={methods}
                  values={values}
                  name={`experiences.${i}.jobdescription`}
                  label="Description"
                  as="textarea"
                />
              </div>
            ))}
          </InspectorCard>

          <InspectorCard
            title="Projects"
            count={projects.length}
            verifyCount={countVerifyIn(projects)}
          >
            {projects.length === 0 && <EmptySectionHint />}
            {projects.map((proj, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <StudioField methods={methods} values={values} name={`projects.${i}.projecttitle`} label="Project Title" />
                  <StudioField methods={methods} values={values} name={`projects.${i}.startDate`} label="Start Date" />
                  <StudioField methods={methods} values={values} name={`projects.${i}.endDate`} label="End Date" />
                </div>
                <StudioListField
                  methods={methods}
                  values={values}
                  name={`projects.${i}.skillstack`}
                  label="Skill Stack (comma separated, max 5)"
                />
                <StudioField
                  methods={methods}
                  values={values}
                  name={`projects.${i}.projectdescription`}
                  label="Description"
                  as="textarea"
                />
              </div>
            ))}
          </InspectorCard>

          <InspectorCard
            title="Education"
            count={education.length}
            verifyCount={countVerifyIn(education)}
          >
            {education.length === 0 && <EmptySectionHint />}
            {education.map((edu, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <StudioField methods={methods} values={values} name={`education.${i}.organisation`} label="Organisation" />
                  <StudioField methods={methods} values={values} name={`education.${i}.degree`} label="Degree" />
                  <StudioField methods={methods} values={values} name={`education.${i}.studyboard`} label="Study Board" />
                  <StudioField methods={methods} values={values} name={`education.${i}.cgpa`} label="CGPA" />
                  <StudioField methods={methods} values={values} name={`education.${i}.startDate`} label="Start Date" />
                  <StudioField methods={methods} values={values} name={`education.${i}.endDate`} label="End Date" />
                </div>
              </div>
            ))}
          </InspectorCard>

          <InspectorCard
            title="Achievements"
            count={achievements.length}
            verifyCount={countVerifyIn(achievements)}
          >
            {achievements.length === 0 && <EmptySectionHint />}
            {achievements.map((ach, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
              >
                <StudioField
                  methods={methods}
                  values={values}
                  name={`achievementsandcertifications.${i}.achtitle`}
                  label="Title"
                />
                <StudioField
                  methods={methods}
                  values={values}
                  name={`achievementsandcertifications.${i}.achdesc`}
                  label="Description"
                  as="textarea"
                />
              </div>
            ))}
          </InspectorCard>
        </div>

        {/* Bottom action bar: Approve & Finalize / Save PDF */}
        <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-white/10 bg-slate-900/95 pt-3 backdrop-blur">
          <button
            type="button"
            onClick={handleApprove}
            className="flex-1 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/30 hover:shadow-md active:scale-[0.98]"
          >
            ✓ Approve &amp; Finalize →
          </button>
          <button
            type="button"
            onClick={downloadResume}
            className="flex-1 rounded-xl border border-teal-400/50 bg-teal-500/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-teal-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-teal-500/30 hover:shadow-md active:scale-[0.98]"
          >
            ⬇ Save PDF
          </button>
        </div>
      </div>

      {/* ------- RIGHT PANE — template switcher + full-scale live preview ------- */}
      <div className="studio-pane-right flex h-[75vh] w-full flex-col items-center gap-3 lg:h-[85vh] lg:w-[52%]">
        <TemplateSwitcher />
        <div className="studio-preview min-h-0 w-full flex-1 overflow-hidden rounded-xl shadow-2xl shadow-black/40 print:overflow-visible print:h-auto print:max-h-none print:w-full print:shadow-none">
          <Page className="h-full" />
        </div>
      </div>
    </div>
  )
}

export default AIResumeStudio