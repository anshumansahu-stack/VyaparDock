import { useContext } from 'react'
import { DataContext } from '../../../../../DataContext';
import TextFieldContainer from '../../../../PageAuxiliaries/TextFieldContainer';

// Bold, template-matched category label ("Languages:") for the inline
// ATS-safe skill rows rendered by Skills.jsx.
const NameOfCategory = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'
  const categoryName = typeof props.tecSk?.category === 'string' ? props.tecSk.category.trim() : '';
  // Phase 6 (Task 4) — non-classic templates inherit the template root font
  // (no hardcoded Inter) so the label matches the body voice; leading-relaxed
  // aligns with the Experience body bullets. (Executive Minimal renders its
  // skills rows through SkillBlock's inline single-paragraph branch instead —
  // this label path serves Classic Serif + Modern Teal only.)
  const fontCls = template === 'classic'
    ? 'font-[EB_Garamond,Georgia,serif]'
    : ''
  return (
    <TextFieldContainer className={(fontCls + ' font-bold w-max whitespace-nowrap items-start! leading-relaxed').trim()}>
    {/* // Whitespace-nowrap prevents the text from wrapping onto a newline */}
      {categoryName ? categoryName + ':' : ""}
    </TextFieldContainer>
    )
}

export default NameOfCategory