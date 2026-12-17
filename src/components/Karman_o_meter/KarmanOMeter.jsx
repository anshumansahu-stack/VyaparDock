import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { ROMContext } from './ROMContext'
import { normalizeDiagnostic, persistResults, clearStoredPrebuiltResume } from './ROMContext'
import NotSubmitted from './ROMComps/NotSubmitted'
import config from '../../config'

const KarmanOMeter = () => {
  const navigate = useNavigate()

  // The Karman-o-meter routes are wrapped in ROMContext's provider in App.jsx.
  const context = useContext(ROMContext)
  const processing = context?.processing ?? false
  const setProcessing = context?.setProcessing ?? (() => { })
  const setAnalysis = context?.setAnalysis ?? (() => { })
  // Live CV draft handed over from the Resume Builder's Re-Audit flow
  // ({ text, label } | null) — analysed as `resume_text` when no PDF is set.
  const prebuiltResume = context?.prebuiltResume ?? null

  const [resumeFile, setResumeFile] = useState(null)
  const [jobDescription, setJobDescription] = useState("")

  const analyseResume = async () => {
    if (!resumeFile && !prebuiltResume?.text) {
      alert("Please upload a PDF resume or load a live draft from the Resume Builder.")
      return
    }

    if (jobDescription.trim().length < 20) {
      alert("Please enter at least 20 characters in the job description.")
      return
    }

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

      const response = await fetch(config.karmanMeterEndpoint, {
        method: "POST",
        body: formData,
      })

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
      navigate('/karman-o-meter/results')
    } catch (error) {
      console.error(error)
      alert(error.message)
    } finally {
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
      processing={processing}
      onAnalyse={analyseResume}
    />
  )
}

export default KarmanOMeter