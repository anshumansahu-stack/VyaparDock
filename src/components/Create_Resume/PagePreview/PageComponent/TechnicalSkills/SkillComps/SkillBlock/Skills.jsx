import React, { useContext } from 'react'
import { DataContext } from '../../../../../DataContext';
import TextFieldContainer from '../../../../PageAuxiliaries/TextFieldContainer';

const Skills = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'
  const skills = Array.isArray(props.tecSk?.skillList)
    ? props.tecSk.skillList.filter((s) => typeof s === 'string' && s.trim() !== '')
    : [];

  // Modern template: compact pill-styled skill badges (still real selectable
  // text, so ATS/print vector output is preserved).
  if (template === 'modern' && skills.length > 0) {
    return (
      <div className='flex w-full flex-wrap gap-[0.6cqw] text-left'>
        {skills.map((skill, i) => (
          <span
            key={`${skill}-${i}`}
            className='rounded-full border border-[#0f2942]/30 bg-[#0f2942]/5 px-[1.1cqw] py-[0.15cqw] text-[1.7cqw] font-semibold text-[#0f2942] print:border-black/40 print:bg-transparent print:text-black print:px-1 print:py-0 print:text-[9px]'
          >
            {skill}
          </span>
        ))}
      </div>
    )
  }

  // Classic + minimal: comma-separated string (e.g., "Python, PostgreSQL, PowerBI")
  const displaySkills = skills.length > 0 ? skills.join(', ') : '';
  return (
    <TextFieldContainer className='font-[Ibarra_Real_Nova] text-left '>
      {displaySkills ? displaySkills : ""}
    </TextFieldContainer>
    )
}

export default Skills