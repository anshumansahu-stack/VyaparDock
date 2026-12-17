import React from 'react'

const ObjectContainer = (props) => {
  return (
    <div className={'relative flex flex-col w-full gap-4 '+props.className}>
        {props.children}
    </div>
  )
}

export default ObjectContainer