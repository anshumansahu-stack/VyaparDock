import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { ROMContext } from './ROMContext'
import { normalizeDiagnostic, persistResults } from './ROMContext'
import NotSubmitted from './ROMComps/NotSubmitted'
import config from '../../config'

const KarmanOMeter = () => {
  const navigate = useNavigate()

  // The Karman-o-meter routes are wrapped in ROMContext's provider in App.jsx.
  const context = useContext(ROMContext)
  const processing = context?.processing ?? false
  const setProcessing = context?.setProcessing ?? (() => { })
  const setAnalysis = context?.setAnalysis ?? (() => { })

  const [resumeFile, setResumeFile] = useState(null)
  const [jobDescription, setJobDescription] = useState("")

  const analyseResume = async () => {
    if (!resumeFile) {
      alert("Please upload a PDF resume.")
      return
    }

    if (jobDescription.trim().length < 20) {
      alert("Please enter at least 20 characters in the job description.")
      return
    }

    const formData = new FormData()
    formData.append("resume_file", resumeFile)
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