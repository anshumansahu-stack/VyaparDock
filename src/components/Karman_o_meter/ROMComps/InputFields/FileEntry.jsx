import React from 'react'

const FileEntry = (props) => {
    const [fileName, setFileName] = React.useState('')
    const [fileSize, setFileSize] = React.useState('')
    const [errorMessage, setErrorMessage] = React.useState('')

    // Update file info when resumeFile changes
    React.useEffect(() => {
        if (props.resumeFile) {
            setFileName(props.resumeFile.name)
            setFileSize(`${(props.resumeFile.size / 1024).toFixed(1)} KB`)
            setErrorMessage('')
        } else {
            setFileName('')
            setFileSize('')
            setErrorMessage('')
        }
    }, [props.resumeFile])

    const handleFileChange = (event) => {
        const file = event.target.files[0]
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

    return (
        <div className={`flex flex-col items-center border-solid border font-[Braah_One] w-full rounded-xl p-4 text-white bg-white/20 ${props.className || ""}`}>
            {fileName ? (
                <div className="w-full">
                    <div className="text-center mb-2">
                        <span className="font-bold">File:</span> {fileName}
                    </div>
                    <div className="text-center mb-3 text-sm opacity-90">
                        <span className="font-bold">Size:</span> {fileSize}
                    </div>
                    <button
                        onClick={() => props.setResumeFile(null)}
                        className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors duration-200"
                    >
                        Remove File
                    </button>
                </div>
            ) : (
                <div className="flex flex-col items-center w-full">
                    {errorMessage && (
                        <div className="text-red-500 text-sm mb-2" role="alert">
                            {errorMessage}
                        </div>
                    )}
                    <label
                        htmlFor="resume-upload"
                        className="flex items-center justify-center cursor-pointer px-6 py-4 min-h-15 min-w-60 rounded-md bg-blue-700 text-white text-[20px] hover:bg-blue-500 transition-colors duration-200 w-full"
                    >
                        Upload Resume +
                    </label>
                    <input
                        id="resume-upload"
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={handleFileChange}
                        aria-label="Upload resume PDF file"
                        aria-describedby="upload-instructions"
                    />
                </div>
            )}
        </div>
    )
}

export default FileEntry
