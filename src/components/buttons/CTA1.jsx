import React from 'react'
import { useNavigate } from 'react-router'

const CTA1 = (props) => {
  const navigate=useNavigate()
  function handleClick(){
    // Subphase 2A — optional onClick override (e.g. the Home mode-chooser
    // modal); falls back to path navigation for existing callers.
    if (props.onClick) {
      props.onClick()
      return
    }
    navigate(props.path)
  }
  return (
      <button  className={'bg-indigo-950 hover:bg-indigo-800 hover:scale-103 hover:-translate-y-1 transition-all text-[1em] font-[Croissant_One] text-indigo-100 font-bold rounded-[20px] w-[15em] max-w-[90%] h-15 px-2 shadow-[0_0_20px_black] '+props.className} onClick={handleClick}>{props.name}</button>
  )
}

export default CTA1
