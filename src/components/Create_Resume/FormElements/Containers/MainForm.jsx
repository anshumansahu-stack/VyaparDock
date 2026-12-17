import React from 'react'
import { FormProvider } from 'react-hook-form'
const MainForm = (props) => {
  return (
    <FormProvider {...props.methods}>
      <form className={"w-full flex flex-col justify-start items-stretch gap-4 overflow-x-hidden no-scrollbar "+ props.className} onSubmit={props.onSubmit}>
        {props.children}
      </form>
    </FormProvider>
  )
}

export default MainForm