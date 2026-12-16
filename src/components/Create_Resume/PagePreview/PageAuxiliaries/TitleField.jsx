import React, { useContext } from 'react'
import { DataContext } from '../../DataContext'
import TextFieldContainer from './TextFieldContainer'
// Template-aware section heading — styling is driven by the selectedTemplate
// value exposed through DataContext ('classic' | 'modern' | 'minimal').
// Every variant renders real selectable text for ATS/print vector export.
const TitleField = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'

  if (template === 'modern') {
    // Modern: crisp geometric sans in deep slate with a subtle teal left-accent bar.
    return (
      <TextFieldContainer className={'font-sans font-bold normal-case tracking-wide text-[#0f2942] print:text-[#0f2942] ' + (props.className || '')}>
        <span
          aria-hidden="true"
          className="inline-block h-[2.4cqw] min-h-3 w-[0.45cqw] min-w-[3px] rounded-full bg-[#0d9488] print:bg-[#0f2942]"
        />
        {props.title}
      </TextFieldContainer>
    )
  }

  if (template === 'minimal') {
    // Minimal: editorial serif with understated uppercase tracked labels.
    return (
      <TextFieldContainer className={'font-[Georgia,serif] font-semibold uppercase tracking-[0.18em] text-slate-800 print:text-black ' + (props.className || '')}>
        {props.title}
      </TextFieldContainer>
    )
  }

  // Classic (default): EB Garamond uppercase serif.
  return (
    <TextFieldContainer className={'uppercase font-[EB_Garamond] font-bold ' + (props.className || '')}>
      {props.title}
    </TextFieldContainer>
  )
}

export default TitleField