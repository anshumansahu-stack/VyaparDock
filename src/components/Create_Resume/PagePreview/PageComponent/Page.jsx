import React from 'react'
import { useContext } from 'react'
import { useLocation } from 'react-router'
import { DataContext } from '../../DataContext'
import Header from './Header/Header'
import Education from './Education/Education'
import Experience from './Experience/Experience'
import Projects from './Projects/Projects'
import TechnicalSkills from './TechnicalSkills/TechnicalSkills'
import PositionsOfResponsibility from './PositionsOfResponsibility/PositionsOfResponsibility'
import Achievements from './Achievements/Achievements'

// ---------------------------------------------------------------------------
// Phase 5 — Template-driven section ordering. Each of the 3 ATS templates
// presents the same 6 sections in a deliberately different sequence:
//   classic → education-first        (Alexander J. Chen style)
//   modern  → experience-first       (Sarah K. Martinez style)
//   minimal → experience & skills-forward (Marcus Vance style)
// Visibility rules stay inside each section component, so the step currently
// being edited in the Step-by-Step form still previews when focused.
// ---------------------------------------------------------------------------
const SECTION_COMPONENTS = {
  education: Education,
  experience: Experience,
  projects: Projects,
  technicalskills: TechnicalSkills,
  responsibilities: PositionsOfResponsibility,
  achievements: Achievements,
}

const SECTION_ORDER = {
  classic: ['education', 'experience', 'projects', 'technicalskills', 'responsibilities', 'achievements'],
  modern: ['experience', 'technicalskills', 'education', 'projects', 'responsibilities', 'achievements'],
  minimal: ['experience', 'technicalskills', 'projects', 'education', 'responsibilities', 'achievements'],
}

const Page = (props) => {
  const { isPrinting, selectedTemplate } = useContext(DataContext) || {}
  const location = useLocation()
  const isViewForm = location.pathname.endsWith('/view_form')
  const template = selectedTemplate || 'classic'
  const sectionOrder = SECTION_ORDER[template] || SECTION_ORDER.classic

  // On /view_form the sheet is the hero: an authentic crisp white A4 paper
  // (794px × 1123px @96dpi) with a drop shadow — no internal scrollbars, no
  // clipping, Header-to-Achievements in one continuous document. Builder
  // routes keep the original inset preview-paper styling 100% untouched, and
  // @media print still re-locks the sheet to the 194mm A4 vector export.
  const sheetClasses = isViewForm
    ? `@container papertoprint w-full min-h-[1123px] bg-white text-black shadow-[0_20px_60px_rgba(0,0,0,0.55)] rounded-sm p-8 sm:p-10 overflow-visible flex flex-col ${isPrinting ? 'pt-0 ' : ''} ${props.className || ''}`
    : `@container papertoprint w-full min-h-[80%] no-scrollbar overflow-hidden overflow-y-scroll p-5 flex flex-col bg-white origin-top-left ${isPrinting ? 'pt-0 ' : ''} ${props.className || ''}`
  return (
    <div data-template={template} className={sheetClasses}>
      <Header />
      {sectionOrder.map((key) => {
        const Section = SECTION_COMPONENTS[key]
        return <Section key={key} />
      })}
    </div>
  )
}

export default Page