import { useContext, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import { allowClick } from '../../utils/clickGuard'
import { startJdProcessingRequest } from '../../utils/garudRequests'
// SESSION-TOKEN — credentials 'include' + Authorization: Bearer fallback.
import { authFetch } from '../../utils/authToken'
import { ROMContext } from './ROMContext'
import { normalizeDiagnostic, persistResults, clearStoredPrebuiltResume } from './ROMContext'
import NotSubmitted from './ROMComps/NotSubmitted'
import config, { VAULT_ARTIFACT_JD_ENDPOINT } from '../../config'

const KarmanOMeter = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { vault, refreshVault } = useAuth()
  // FINAL v2.1 — saved Vault JDs power the "Select from Saved ▾" header
  // dropdown + the new-JD save prompt (both no-op while the bucket is empty).
  const savedJDs = Array.isArray(vault?.savedJDs) ? vault.savedJDs : []

  // The Karman-o-meter routes are wrapped in ROMContext's provider in App.jsx.
  const context = useContext(ROMContext)
  const processing = context?.processing ?? false
  const setProcessing = context?.setProcessing ?? (() => { })
  const setAnalysis = context?.setAnalysis ?? (() => { })
  // Live CV draft handed over from the Resume Builder's Re-Audit flow
  // ({ text, label } | null) — analysed as `resume_text` when no PDF is set.
  const prebuiltResume = context?.prebuiltResume ?? null

  const [resumeFile, setResumeFile] = useState(null)
  // Purification (Task 3) — adaptive wait state for the in-flight analysis:
  // { elapsed, slow, keepWaiting } reported every second by
  // startJdProcessingRequest; the CTA shows the live counter and, past 20s,
  // the "Slow network detected" label + Keep Waiting / Cancel controls.
  const [jdWait, setJdWait] = useState(null)
  const jdControlsRef = useRef(null)
  // FINAL v2 — "Analyze in Karman-o-Meter →" from Vault JD Storage seeds the
  // textarea once per mount (router state { jd }).
  const [jobDescription, setJobDescription] = useState(() => {
    const handoff = location.state?.jd
    return typeof handoff === 'string' ? handoff : ''
  })

  const normalizeJD = (value) =>
    String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()

  // Non-intrusive save prompt: fires AFTER the validation gate when the
  // submitted JD is NEW (not already in savedJDs) — never blocks the analysis
  // (the SweetAlert promise resolves independently of the fetch below).
  const promptSaveJD = () => {
    const text = jobDescription.trim()
    if (!text || savedJDs.some((jd) => normalizeJD(jd?.text) === normalizeJD(text))) return
    // FINAL v2.1 — compact dialog: title + Yes/No ONLY (the white explanatory
    // paragraph is gone; same chrome + title as the QuickCraft save prompt).
    Swal.fire({
      title: '<strong>Save this JD to Vault JD Storage?</strong>',
      icon: 'question',
      color: 'white',
      showCancelButton: true,
      width: COMPACT_SWAL_WIDTH,
      customClass: COMPACT_SWAL_CLASS,
      confirmButtonText: '<b>Yes, Save</b>',
      cancelButtonText: '<b>No</b>',
    }).then(async (result) => {
      if (!result?.isConfirmed) return
      try {
        const response = await authFetch(VAULT_ARTIFACT_JD_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        })
        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          throw new Error(data?.detail || `JD save failed (HTTP ${response.status})`)
        }
        // FINAL v2.1 — immediate context sync (same stale-badge fix as Resume
        // Storage): Vault JD Storage renders correctly without a reload.
        await refreshVault?.()
        toast.success('JD saved to Vault JD Storage 🦅')
      } catch (error) {
        toast.error(error?.message || 'Could not save this JD to your Vault.')
      }
    })
  }

  const analyseResume = async () => {
    // Spam guard (FINAL v2.1) — rapid repeated clicks on Analyse are blocked
    // with the single throttled "Yo, calm down! Too many clicks!" toast.
    if (!allowClick('karman-analyse')) return
    if (!resumeFile && !prebuiltResume?.text) {
      alert("Please upload a PDF resume or load a live draft from the Resume Builder.")
      return
    }

    if (jobDescription.trim().length < 20) {
      alert("Please enter at least 20 characters in the job description.")
      return
    }

    // FINAL v2 — non-intrusive "save this JD?" prompt for NEW JDs (fires in
    // parallel with the analysis; never blocks it).
    promptSaveJD()

    const formData = new FormData()
    if (resumeFile) {
      formData.append("resume_file", resumeFile)
    } else {
      // Re-Audit handoff: the builder's serialized live CV rides as
      // resume_text (the backend prefers the PDF when both are present).
      formData.append("resume_text", prebuiltResume.text)
    }
    formData.append("job_description", jobDescription)
    formData.append("scoring_method", "cosine")

    try {
      setProcessing(true)

      // Purification (Task 3) — ADAPTIVE wait on the JD-processing request:
      // no hard cutoff (the backend auto-retries dense JDs with progressive
      // 20s -> 35s -> 45s timeouts — up to ~105s of legitimate work). A live
      // elapsed counter drives the CTA; past 20s the "Slow network detected"
      // state reveals Keep Waiting / Cancel so hostel-network users can let
      // the analysis finish cleanly. A 150s safety backstop still aborts a
      // genuinely dead request; user Cancel aborts immediately.
      const { promise, cancel, keepWaiting } = startJdProcessingRequest(
        config.karmanMeterEndpoint,
        { method: "POST", body: formData },
        { onWait: setJdWait }
      )
      jdControlsRef.current = { cancel, keepWaiting }
      const response = await promise

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || "Resume analysis failed")
      }

      // Normalize the expanded backend diagnostic payload and hand it to
      // the results page (context + sessionStorage) before navigating there.
      // The submitted JD text rides along via extras so the results page can
      // ground the AI resume draft (POST /generate-resume-draft) in it.
      const normalized = normalizeDiagnostic(data, { job_description: jobDescription })
      setAnalysis(normalized)
      persistResults(normalized)
      // Analysis complete — retire any builder live-draft handoff (the draft
      // stays loaded only until "Switch to PDF Upload" or a finished analysis).
      clearStoredPrebuiltResume()
      navigate('/karman_o_meter/results')
    } catch (error) {
      console.error(error)
      // User cancel → info toast; provider stall (150s safety backstop) →
      // clear, non-hanging RETRY TOAST (the JD text stays in the textarea);
      // genuine failures keep the existing alert path.
      if (error?.isJdCancelled) {
        toast.info('Analysis cancelled')
      } else if (error?.isJdTimeout) {
        toast.error(error.message)
      } else {
        alert(error.message)
      }
    } finally {
      jdControlsRef.current = null
      setJdWait(null)
      setProcessing(false)
    }
  }

  // Single centered landing column lives in NotSubmitted (the previous
  // two-column layout with the illustration has been removed).
  return (
    <NotSubmitted
      resumeFile={resumeFile}
      setResumeFile={setResumeFile}
      jobDescription={jobDescription}
      setJobDescription={setJobDescription}
      savedJDs={savedJDs}
      processing={processing}
      onAnalyse={analyseResume}
      jdWait={jdWait}
      onKeepWaiting={() => jdControlsRef.current?.keepWaiting?.()}
      onCancelJd={() => jdControlsRef.current?.cancel?.()}
    />
  )
}

export default KarmanOMeter