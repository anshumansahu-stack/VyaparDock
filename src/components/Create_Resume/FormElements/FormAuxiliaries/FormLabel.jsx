import React from 'react'
const FormLabel = (props) => {
  return (
    <label className={'font-[Braah_One] text-[17px] text-white flex justify-start '+ props.className}>{props.label}</label>
  )
}

export default FormLabel