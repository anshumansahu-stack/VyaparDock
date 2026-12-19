import { useState } from 'react'
import { useNavigate } from 'react-router'
import Hero from './Hero'
import MainContent from './MainContent/MainContent'
import SecondaryContent from './SecondaryContent/SecondaryContent'
import Ender from './Ender'
import ModeChooserModal from './ModeChooserModal'
import { useAuth } from '../Auth/AuthContext'
const Home = () => {
  // Subphase 2A — "Create Resume" mode chooser (QuickCraft vs Manual Builder).
  // Both Home CTAs open this modal instead of navigating straight to the
  // builder; the Manual option opens the bare builder (blank slate — saved
  // resumes now load from Vault Resume Storage, the startup prompt is gone).
  // FINAL v2 — signed-in users instead land on Vault Resume Storage
  // (/vault?tab=resumes&mode=create): the "+ Create Blank Resume" action card
  // (Blank Manual / QuickCraft) lives there, alongside their saved resumes.
  // Guests keep the mode chooser (the vault requires a Google session).
  const navigate = useNavigate()
  const { authStatus } = useAuth()
  const [chooserOpen, setChooserOpen] = useState(false)
  const openChooser = () => {
    if (authStatus === 'authenticated') {
      navigate('/vault?tab=resumes&mode=create')
      return
    }
    setChooserOpen(true)
  }
  return (
    <div style={{background: 'linear-gradient(to left, #2c5364, #203a43, #0f2027)'}} className='flex flex-col justify-end items-center gap-2 px-[2.5%]'>
      <Hero onOpenChooser={openChooser}></Hero>
      <MainContent onOpenChooser={openChooser}></MainContent>
      <SecondaryContent></SecondaryContent>
      <Ender></Ender>
      <ModeChooserModal open={chooserOpen} onClose={() => setChooserOpen(false)} />
    </div>
  )
}

export default Home