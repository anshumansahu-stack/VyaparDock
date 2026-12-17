import React from 'react'
import { DataContext } from '../../DataContext'
import { useContext } from 'react'
// Template-aware section divider — border weight/color follows the selected
// resume template ('classic' | 'modern' | 'minimal') from DataContext.
const Separator = () => {
  const { isPrinting, selectedTemplate } = useContext(DataContext) || {}
  const template = selectedTemplate || 'classic'
  const borderCls =
    template === 'modern'
      ? 'border-b border-slate-200'             // subtle light-gray rule (the teal accent underline lives in TitleField)
      : template === 'minimal'
        ? 'border-b border-slate-300'           // thin 1px muted gray rule
        : 'border-b-[1.5px] border-black'       // classic crisp 1.5px solid black divider
  return (
    <div className={`w-full ${borderCls} ${isPrinting?'mt-3':''}`}>

    </div>
  )
}

export default Separator