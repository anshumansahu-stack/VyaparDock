import React, { useContext } from 'react'
import { DataContext } from '../../../../../DataContext';
import TextFieldContainer from '../../../../PageAuxiliaries/TextFieldContainer';

// Bold, template-matched category label ("Languages:") for the inline
// ATS-safe skill rows rendered by Skills.jsx.
const NameOfCategory = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'
  const categoryName = typeof props.tecSk?.category === 'string' ? props.tecSk.category.trim() : '';
  const fontCls = template === 'classic'
    ? 'font-[EB_Garamond,Georgia,serif]'
    : 'font-[Inter,ui-sans-serif,system-ui,sans-serif]'
  return (
    <TextFieldContainer className={fontCls + ' font-bold w-max whitespace-nowrap items-start!'}>
    {/* // Whitespace-nowrap prevents the text from wrapping onto a newline */}
      {categoryName ? categoryName + ':' : ""}
    </TextFieldContainer>
    )
}

export default NameOfCategory