import React, { useContext, useState } from 'react'
import { toast } from 'react-toastify'
import { DataContext } from '../../DataContext'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../../../config'
import { readStoredResults } from '../../../Karman_o_meter/ROMContext'
import { loadPendingSkillGroups, mergeSuggestedSkillGroups } from './aiDraftUtils'

// ---------------------------------------------------------------------------
// GarudFieldButton — targeted "✨ Refine with Garud" inline action rendered
// next to the description labels of ProfessionalExperience (jobdescription),
// Projects (projectdescription), and PositionsOfResponsibility (posdescription).
//
// On click it sends a section-scoped refinement_instruction to
// POST /generate-resume-draft ("Refine and quantify only <section>[i] bullet
// points ... Keep all other sections unchanged."), pushes the pre-enhancement
// snapshot onto draftHistory (so the Garud copilot strip's Undo still works),
// writes ONLY that one field back via methods.setValue(..., { shouldDirty }),
// and confirms with a toast. Grounding (resume_text / job_description) comes
// from the persisted Karman-o-meter results in sessionStorage.
// ---------------------------------------------------------------------------
const GarudFieldButton = ({ sectionKey, fieldKey, sectionLabel, index }) => {
  const { methods, setDraftHistory, setPendingSkillGroups } = useContext(DataContext) || {}
  const [enhancing, setEnhancing] = useState(false)

  const handleEnhance = async () => {
    if (enhancing || !methods) return

    const karman = readStoredResults()
    const resumeText =
      typeof karman?.extracted_resume_text === 'string' ? karman.extracted_resume_text : ''
    const jobDescription =
      typeof karman?.job_description === 'string' ? karman.job_description : ''

    // Progressive state continuity: current_draft (methods.getValues()) is the
    // strict canonical base — resume_text is optional read-only background, so
    // this works without a stored audit as long as a JD is available.
    if (!resumeText.trim() && !jobDescription.trim()) {
      toast.warn(
        'Garud needs your analyzed resume — run a Karman-o-meter audit first, then retry.'
      )
      return
    }

    setEnhancing(true)
    try {
      const refinementInstruction =
        `Refine and quantify only ${sectionLabel}[${index}] bullet points using strong ` +
        'action verbs and measurable impact aligned with the JD. Keep all other sections unchanged.'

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
        throw new Error(data?.detail || data?.error || 'Garud enhancement failed')
      }

      const refinedDraft = data?.draft ?? data
      const enhancedText = refinedDraft?.[sectionKey]?.[index]?.[fieldKey]
      if (typeof enhancedText !== 'string' || !enhancedText.trim()) {
        throw new Error('Garud returned an empty enhancement for this section.')
      }

      // Push the pre-enhancement snapshot so the Garud strip's Undo still
      // restores the previous version of the whole draft.
      setDraftHistory?.((prev) => [...(Array.isArray(prev) ? prev : []), methods.getValues()])

      // Surgical single-field update — every other section stays untouched.
      methods.setValue(`${sectionKey}.${index}.${fieldKey}`, enhancedText, {
        shouldDirty: true,
        shouldTouch: true,
      })

      // Keep the local cache in sync, like every other mutation does.
      try {
        localStorage.setItem(
          'vyapardock_resume_cache',
          JSON.stringify(methods.getValues())
        )
      } catch {
        // storage may be unavailable; ignore
      }

      // Refresh the staged suggested-skill review pool from the server
      // response (merged with any still-unreviewed groups; the backend
      // already excludes skills present in the just-refined current_draft).
      if (Array.isArray(data?.suggested_skill_groups) && typeof setPendingSkillGroups === 'function') {
        setPendingSkillGroups(
          mergeSuggestedSkillGroups(loadPendingSkillGroups() ?? [], data.suggested_skill_groups)
        )
      }

      toast.success('Garud enhanced your bullets! 🦅')
    } catch (error) {
      toast.error(error?.message || 'Something went wrong while enhancing this section.')
    } finally {
      setEnhancing(false)
    }
  }

  return (
    <button
      type='button'
      onClick={handleEnhance}
      disabled={enhancing}
      aria-label={`Refine this description with Garud`}
      className='no-print inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
    >
      {enhancing ? (
        <>
          <span className='h-3 w-3 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
          Garud…
        </>
      ) : (
        '✨ Refine with Garud'
      )}
    </button>
  )
}

export default GarudFieldButton