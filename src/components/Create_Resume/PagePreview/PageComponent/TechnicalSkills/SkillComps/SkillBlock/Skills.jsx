import React, { useContext } from 'react'
import { DataContext } from '../../../../../DataContext';
import TextFieldContainer from '../../../../PageAuxiliaries/TextFieldContainer';

// Phase 5 — ATS-safe inline skill rows across ALL 3 templates:
// "Category: skill1, skill2, skill3" with zero pill boxes or badge
// containers that could break ATS text parsing. The font family is
// template-matched (classic serif vs Inter sans); the bold "Category:"
// label itself renders in NameOfCategory.
const Skills = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'
  const skills = Array.isArray(props.tecSk?.skillList)
    ? props.tecSk.skillList.filter((s) => typeof s === 'string' && s.trim() !== '')
    : [];

  const fontCls = template === 'classic'
    ? 'font-[EB_Garamond,Georgia,serif]'
    : 'font-[Inter,ui-sans-serif,system-ui,sans-serif]'

  // Comma-separated inline list (e.g., "Python, PostgreSQL, PowerBI")
  const displaySkills = skills.length > 0 ? skills.join(', ') : '';
  return (
    <TextFieldContainer className={fontCls + ' text-left'}>
      {displaySkills ? displaySkills : ""}
    </TextFieldContainer>
    )
}

export default Skills