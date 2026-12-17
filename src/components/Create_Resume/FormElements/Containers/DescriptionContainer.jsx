import React from 'react'

// Description card: label row (with inline GarudFieldButton) + textarea,
// styled as its own dark slate glass surface matching FormDiv / FormEntry.
const DescriptionContainer = (props) => {
  return (
    <div className={'flex w-full flex-col items-stretch gap-2 bg-slate-800/50 border border-slate-700/60 rounded-xl p-4 sm:p-5 ' + (props.className || '')}>
        {props.children}
    </div>
  )
}

export default DescriptionContainer