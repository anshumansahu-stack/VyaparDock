import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { useContext } from 'react'
import { ROMContext } from './ROMContext'
import { normalizeDiagnostic, persistResults } from './ROMContext'
import Column from './ROMComps/Column'
import WelcomeText from './ROMComps/WelcomeText'
import TextAreaEntry from './ROMComps/InputFields/TextAreaEntry'
import FileEntry from './ROMComps/InputFields/FileEntry'
import NotSubmitted from './ROMComps/NotSubmitted'
import AboutText from './ROMComps/AboutText'
import TitleText from './ROMComps/TitleText'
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
      const normalized = normalizeDiagnostic(data)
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

  return (
    <div className='h-[89.5%] w-full flex gap-5 p-5'>
      <Column className='flex flex-col gap-5 overflow-y-scroll no-scrollbar'>
        <div className='flex flex-col w-full gap-10 items-start justify-center'>
          <TitleText />
          <WelcomeText />
          <AboutText />
        </div>
        <div className='flex flex-col gap-5 justify-around w-full min-h-[70%]'>
          <FileEntry
            className="min-h-[45%]"
            resumeFile={resumeFile}
            setResumeFile={setResumeFile}
          />

          <TextAreaEntry
            placeholder="Paste your job description here..."
            className="w-full min-h-[45%]"
            id="jobDescription"
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
          />
          <button
            type="button"
            onClick={analyseResume}
            disabled={processing}
            className="rounded-md bg-blue-700 px-6 py-3 text-white disabled:opacity-50"
          >
            {processing ? "Analysing..." : "Analyse Resume"}
          </button>
        </div>
      </Column>
      <Column className=' flex justify-center'>
        <NotSubmitted />
      </Column>
    </div>
  )
}

export default KarmanOMeter
