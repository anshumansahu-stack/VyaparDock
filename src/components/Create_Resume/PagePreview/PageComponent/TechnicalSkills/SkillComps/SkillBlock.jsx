import { useContext } from 'react'
import { DataContext } from '../../../../DataContext'
import TextFieldContainer from '../../../PageAuxiliaries/TextFieldContainer'
import NameOfCategory from './SkillBlock/NameOfCategory'
import Skills from './SkillBlock/Skills'

const SkillBlock = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'

  // Phase 6 (Task 4) — Executive Minimal: the Technical Skills rows speak
  // with the EXACT same voice as the Experience body bullets — IBM Plex Sans
  // (inherited from the template root), the shared TextFieldContainer body
  // scale, leading-relaxed line height and one continuous inline-wrapping
  // paragraph ("Category: skill1, skill2, …"). The classic/modern flex row
  // (bold nowrap label + hanging value column) is kept untouched there.
  if (template === 'minimal') {
    const category =
      typeof props.tecSk?.category === 'string' ? props.tecSk.category.trim() : ''
    const skills = Array.isArray(props.tecSk?.skillList)
      ? props.tecSk.skillList.filter((s) => typeof s === 'string' && s.trim() !== '')
      : []
    const inlineLine = [category ? `${category}:` : '', skills.join(', ')]
      .filter(Boolean)
      .join(' ')
    return (
      <TextFieldContainer className='w-full items-start justify-start text-left leading-relaxed'>
        {inlineLine}
      </TextFieldContainer>
    )
  }

  return (
    <div className='flex justify-start gap-2 w-full pt-2'>
          <NameOfCategory tecSk={props.tecSk}/>
          <Skills tecSk={props.tecSk}/>
    </div>
  )
}

export default SkillBlock