import React from 'react'
import Page from './PageComponent/Page'
import TemplateSwitcher from './TemplateSwitcher'
import { useLocation } from 'react-router'

const PagePreview = () => {
  const location=useLocation()

  if (location.pathname.endsWith('/view_form')) {
    return null;
  }
  return (
    <div className="no-print flex flex-col justify-center w-[24%] h-full text-center gap-3 font-[Braah_One] text-[30px] text-white">
        Preview:
        <TemplateSwitcher className="mx-auto text-[11px]" />
        <Page></Page>
    </div>
  )
}

export default PagePreview