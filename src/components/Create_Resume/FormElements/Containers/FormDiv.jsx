import React from 'react'

const FormDiv = (props) => {
  return (
    <div className={'flex flex-col items-stretch gap-4 w-full bg-slate-800/50 border border-slate-700/60 rounded-xl p-4 sm:p-5 '+props.className}>
        {props.children}
    </div>
  )
}

export default FormDiv