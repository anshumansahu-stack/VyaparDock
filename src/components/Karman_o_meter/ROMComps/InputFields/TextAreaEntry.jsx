import React from 'react'

const TextAreaEntry = (props) => {
  const value = props.value || ''
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0
  const textareaRef = React.useRef(null)

  // Re-Audit handoff: auto-focus the JD box when the Resume Builder sends
  // focusJd, so the user can paste the new Job Description immediately.
  React.useEffect(() => {
    if (props.autoFocus) {
      textareaRef.current?.focus()
    }
  }, [props.autoFocus])

  const handleClear = () => {
    if (props.onChange) {
      props.onChange({ target: { value: '' } })
    }
  }

  return (
    <div className={`relative w-full ${props.className || ''}`}>
      <textarea
        ref={textareaRef}
        className='no-scrollbar h-full min-h-[9rem] w-full resize-none rounded-xl border border-slate-800 bg-slate-950/60 p-4 pr-10 text-sm leading-relaxed text-slate-200 outline-none transition-all duration-200 placeholder:text-slate-500 focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20'
        placeholder={props.placeholder}
        id={props.id}
        value={props.value}
        onChange={props.onChange}
      />
      {value.length > 0 && (
        <button
          type='button'
          onClick={handleClear}
          aria-label='Clear job description'
          title='Clear'
          className='absolute right-2.5 top-2.5 rounded-md border border-transparent px-1.5 py-0.5 text-xs text-slate-500 transition-all duration-200 hover:border-slate-700 hover:bg-slate-800 hover:text-slate-300 active:scale-95'
        >
          ✕
        </button>
      )}
      <span className='pointer-events-none absolute bottom-2.5 right-3 text-[11px] text-slate-500'>
        {wordCount} word{wordCount === 1 ? '' : 's'} · {value.length} chars
      </span>
    </div>
  )
}

export default TextAreaEntry