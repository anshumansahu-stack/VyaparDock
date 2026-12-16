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
      ? 'border-b-2 border-[#0f2942]'          // crisp slate rule under sans headings
      : template === 'minimal'
        ? 'border-b border-slate-400'           // lightweight 1px muted gray rule
        : 'border-b-2 border-black'             // classic solid black divider
  return (
    <div className={`w-full ${borderCls} ${isPrinting?'mt-3':''}`}>

    </div>
  )
}

export default Separator