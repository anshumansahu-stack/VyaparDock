import React from 'react'

const FormSubSubDiv = (props) => {
  return (
    <div className={'flex flex-col items-start gap-1 w-full '+ (props.className || '')}>
        {props.children}
        </div>
  )
}

export default FormSubSubDiv