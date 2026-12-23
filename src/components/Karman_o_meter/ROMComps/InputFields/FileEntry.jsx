import React, { useContext } from 'react'
import { ROMContext, clearStoredPrebuiltResume } from '../../ROMContext'

const FileEntry = (props) => {
    const [fileName, setFileName] = React.useState('')
    const [fileSize, setFileSize] = React.useState('')
    const [errorMessage, setErrorMessage] = React.useState('')
    const [dragging, setDragging] = React.useState(false)

    // Live-draft Re-Audit handoff from the Resume Builder (App.jsx provider).
    const context = useContext(ROMContext)
    const prebuiltResume = context?.prebuiltResume ?? null

    // Update file info when resumeFile changes — RENDER-PHASE reset (the
    // house pattern in VaultPage.jsx / Navbar.jsx dropdowns): when the
    // incoming file identity changes, resync all three display states
    // DURING render instead of a setState-in-effect cascade
    // (react-hooks/set-state-in-effect). The `undefined` sentinel makes the
    // very first render resync too, preserving the old effect's mount
    // behaviour for an already-present resumeFile handoff.
    const [prevResumeFile, setPrevResumeFile] = React.useState(undefined)
    if (prevResumeFile !== props.resumeFile) {
        setPrevResumeFile(props.resumeFile)
        if (props.resumeFile) {
            setFileName(props.resumeFile.name)
            setFileSize(`${(props.resumeFile.size / 1024).toFixed(1)} KB`)
            setErrorMessage('')
        } else {
            setFileName('')
            setFileSize('')
            setErrorMessage('')
        }
    }

    const processFile = (file) => {
        if (!file) return

        // Check file type
        if (file.type !== 'application/pdf') {
            setErrorMessage('Please select a valid PDF file.')
            props.setResumeFile(null)
            return
        }

        // Check file size (5 MB limit)
        const maxSize = 5 * 1024 * 1024 // 5 MB in bytes
        if (file.size > maxSize) {
            setErrorMessage('File should not exceed 5 MB.')
            props.setResumeFile(null)
            return
        }

        // If all checks pass, set the file
        props.setResumeFile(file)
    }

    const handleFileChange = (event) => {
        processFile(event.target.files[0])
        // Reset the input so re-selecting the same file still triggers onChange (replace flow)
        event.target.value = ''
    }

    const handleDrop = (event) => {
        event.preventDefault()
        setDragging(false)
        processFile(event.dataTransfer.files && event.dataTransfer.files[0])
    }

    return (
        <div className={`w-full ${props.className || ''}`}>
            {fileName ? (
                /* Attached file card */
                <div className='animate-scale-in flex w-full items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-800/60 p-3.5'>
                    <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-400'>
                        <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' className='h-5 w-5' aria-hidden='true'>
                            <path strokeLinecap='round' strokeLinejoin='round' d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' />
                            <path strokeLinecap='round' strokeLinejoin='round' d='M14 2v6h6' />
                            <path strokeLinecap='round' strokeLinejoin='round' d='M9 13h6M9 17h4' />
                        </svg>
                    </span>
                    <div className='min-w-0 flex-1'>
                        <p className='truncate text-sm font-semibold text-slate-100'>{fileName}</p>
                        <div className='mt-1 flex flex-wrap items-center gap-1.5'>
                            <span className='rounded-full border border-slate-600/60 bg-slate-900/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400'>
                                PDF · {fileSize}
                            </span>
                            <span className='rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300'>
                                Ready
                            </span>
                        </div>
                    </div>
                    <button
                        type='button'
                        onClick={() => props.setResumeFile(null)}
                        aria-label='Remove file'
                        title='Remove file'
                        className='rounded-lg border border-transparent p-2 text-slate-400 transition-all duration-200 hover:border-rose-500/20 hover:bg-rose-500/10 hover:text-rose-400 active:scale-95'
                    >
                        <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' className='h-4 w-4' aria-hidden='true'>
                            <path strokeLinecap='round' strokeLinejoin='round' d='M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6' />
                            <path strokeLinecap='round' strokeLinejoin='round' d='M10 11v6M14 11v6' />
                        </svg>
                    </button>
                </div>
            ) : prebuiltResume ? (
                /* Live-draft card handed over from the Resume Builder Re-Audit flow */
                <div className='animate-scale-in flex w-full items-center gap-3 rounded-xl border border-teal-500/30 bg-teal-500/10 p-3.5'>
                    <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-500/10 text-lg'>
                        🦅
                    </span>
                    <div className='min-w-0 flex-1'>
                        <p className='truncate text-sm font-semibold text-slate-100'>
                            Loaded from Resume Builder: <span className='text-teal-300'>{prebuiltResume.label}</span>
                        </p>
                        <div className='mt-1 flex flex-wrap items-center gap-1.5'>
                            <span className='rounded-full border border-slate-600/60 bg-slate-900/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400'>
                                Live text draft
                            </span>
                            <span className='rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300'>
                                Ready
                            </span>
                        </div>
                    </div>
                    <button
                        type='button'
                        onClick={() => {
                          // Explicit opt-out: drop the handoff from context AND
                          // the sessionStorage backup (survives refreshes).
                          context?.setPrebuiltResume?.(null)
                          clearStoredPrebuiltResume()
                        }}
                        className='shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 transition-all duration-200 hover:bg-white/10 hover:text-white active:scale-95'
                    >
                        Switch to PDF Upload
                    </button>
                </div>
            ) : (
                /* Glassmorphic dropzone */
                <label
                    htmlFor='resume-upload'
                    onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`group flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-all duration-300 ${
                        dragging
                            ? 'border-teal-400/70 bg-slate-800/70'
                            : 'border-slate-700 bg-slate-800/40 hover:border-teal-400/70 hover:bg-slate-800/70'
                    }`}
                >
                    {errorMessage && (
                        <div className='mb-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300' role='alert'>
                            {errorMessage}
                        </div>
                    )}
                    <span className='flex h-11 w-11 items-center justify-center rounded-full bg-teal-500/10 text-teal-400 transition-transform duration-300 group-hover:-translate-y-0.5'>
                        <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' className='h-5 w-5' aria-hidden='true'>
                            <path strokeLinecap='round' strokeLinejoin='round' d='M12 16V4m0 0 4 4m-4-4-4 4' />
                            <path strokeLinecap='round' strokeLinejoin='round' d='M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2' />
                        </svg>
                    </span>
                    <span className='text-sm font-semibold text-slate-200'>
                        Upload Resume <span className='text-teal-400'>+</span>
                    </span>
                    <span id='upload-instructions' className='text-xs text-slate-500'>
                        Drag &amp; drop your PDF here, or click to browse · up to 5 MB
                    </span>
                    <input
                        id='resume-upload'
                        type='file'
                        accept='.pdf'
                        className='hidden'
                        onChange={handleFileChange}
                        aria-label='Upload resume PDF file'
                        aria-describedby='upload-instructions'
                    />
                </label>
            )}
        </div>
    )
}

export default FileEntry