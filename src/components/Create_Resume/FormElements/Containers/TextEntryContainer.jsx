import React from 'react'

const TextEntryContainer = (props) => {
  //Container for arranging text entries where text description entries are to be arranged.
  return (
    <div className={'flex w-full flex-col gap-3 ' + (props.className || '')}>
        {props.children}
    </div>
  )
}

export default TextEntryContainer