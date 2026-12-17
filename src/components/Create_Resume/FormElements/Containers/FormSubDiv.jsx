import React from 'react'

const FormSubDiv = (props) => {
  return (
    <div className={'flex flex-col items-start gap-1.5 w-full '+ props.className}>
        {props.children}
    </div>
  )
}

export default FormSubDiv