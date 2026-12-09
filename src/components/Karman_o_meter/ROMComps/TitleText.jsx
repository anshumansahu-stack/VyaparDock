import React from 'react'

// Top status pill — mirrors the "• Analysis Complete" badge on the results page.
const TitleText = () => {
  return (
    <span className='inline-flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-800/80 px-3.5 py-1 text-xs font-medium uppercase tracking-wider text-teal-300'>
      <span className='h-1.5 w-1.5 animate-pulse rounded-full bg-teal-400' />
      Karman-o-meter Free Resume Analyser
    </span>
  )
}

export default TitleText