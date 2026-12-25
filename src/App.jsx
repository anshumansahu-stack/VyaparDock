import './App.css'
import { useState } from 'react'
import Home from './components/Home/Home';
import Navbar from './components/Navbar'
import CreateResume from './components/Create_Resume/CreateResume';
import UniversalWrapper from './components/UniversalWrapper';
import NotFound404 from './components/NotFound404';
import { createBrowserRouter, Navigate, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import PersonalDetails from './components/Create_Resume/FormEntry/FEComponents/OutletComps/PersonalDetails';
import ProfessionalExperience from './components/Create_Resume/FormEntry/FEComponents/OutletComps/ProfessionalExperience'
import Education from './components/Create_Resume/FormEntry/FEComponents/OutletComps/Education';
import Projects from './components/Create_Resume/FormEntry/FEComponents/OutletComps/Projects';
import TechnicalSkills from './components/Create_Resume/FormEntry/FEComponents/OutletComps/TechnicalSkills';
import PositionsOfResponsibility from './components/Create_Resume/FormEntry/FEComponents/OutletComps/PositionsOfResponsibility';
import AchievementsAndCertifications from './components/Create_Resume/FormEntry/FEComponents/OutletComps/AchievementsAndCertifications';
import Page from './components/Create_Resume/PagePreview/PageComponent/Page';
import KarmanOMeter from './components/Karman_o_meter/KarmanOMeter';
import KarmanResultsPage from './components/Karman_o_meter/KarmanResultsPage';
import QuickCraft from './components/QuickCraftWorkspace/QuickCraftWorkspace';
import SandhaanWorkspace from './components/Sandhaan/SandhaanWorkspace';
import VaultPage from './components/Vault/VaultPage';
import { ROMContext, normalizePrebuiltResume, readStoredPrebuiltResume } from './components/Karman_o_meter/ROMContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Provider shared by the /karman_o_meter and /karman_o_meter/results routes.
// It exposes the analysis state (processing / analysis) plus the live-draft
// Re-Audit handoff (prebuiltResume) through ROMContext.
const KarmanRouteProvider = ({ children }) => {
  const location = useLocation();
  const [processing, setProcessing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  // Live CV draft handed over from the Resume Builder's Re-Audit flow (router
  // state: prebuiltResumeText / prebuiltLabel / focusJd). Consumed by
  // FileEntry (active-source card) and KarmanOMeter.analyseResume (resume_text).
  // Router state first (fresh handoff); sessionStorage fallback so a refresh
  // of /karman_o_meter after "Enter a New JD" keeps the live draft loaded.
  const [prebuiltResume, setPrebuiltResume] = useState(
    () => normalizePrebuiltResume(location.state) ?? readStoredPrebuiltResume()
  );
  const contextValue = {
    processing,
    setProcessing,
    analysis,
    setAnalysis,
    prebuiltResume,
    setPrebuiltResume,
  };
  return (
    <ROMContext.Provider value={contextValue}>
      {children}
    </ROMContext.Provider>
  );
};

// Child routes shared by /edit_resume (Phase 1 rename — the legacy
// /create_resume, /create-resume and /create-resume/* paths all redirect here
// via LegacyPathRedirect below).
const editResumeChildRoutes = [
  {
    path: 'personal_details',
    element:
      <PersonalDetails />
  },
  {
    path: 'education',
    element:
      <Education />
  },
  {
    path: 'professional_experience',
    element:
      <ProfessionalExperience />
  },
  {
    path: 'technical_skills',
    element:
      <TechnicalSkills />
  },
  {
    path: 'projects',
    element:
      <Projects />
  },
  {
    path: 'positions_of_responsibility',
    element:
      <PositionsOfResponsibility />
  },
  {
    path: 'achievements_and_certifications',
    element:
      <AchievementsAndCertifications />
  },
  {
    path: 'view_form',
    element:
      <Page />
  }
]

// Landing on bare /edit_resume (e.g. from the Home mode chooser, the navbar
// Create Resume dropdown, or the legacy /create_resume + /create-resume
// redirects with loadResume / suggestedSkills in location.state) forwards that
// state into the builder flow.
const EditResumeEntryRedirect = () => {
  const location = useLocation()
  return <Navigate to="/edit_resume/personal_details" replace state={location.state} />
}

// Subphase 2A — legacy hyphenated path redirects. Bookmarks, internal links and
// handoffs to the old routes (/create-resume, /karman-o-meter, /quick-craft)
// land here and are replaced by the canonical underscore paths, preserving the
// sub-path AND the router state (suggestedSkills, prebuiltResumeText, from...).
const LegacyPathRedirect = ({ legacyPrefix, canonicalPrefix }) => {
  const location = useLocation()
  const subPath = location.pathname.slice(legacyPrefix.length) // '' or '/step_name'
  return <Navigate to={`${canonicalPrefix}${subPath}`} replace state={location.state} />
}

const router = createBrowserRouter([
  {
    path: "/",
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <Home></Home>
      </UniversalWrapper>
  },
  {
    // Phase 1 rename — the manual resume builder's canonical route is now
    // /edit_resume (the legacy /create_resume keeps resolving via the
    // <Navigate to="/edit_resume" replace /> redirect registered below).
    path: "/edit_resume",
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <CreateResume></CreateResume>
      </UniversalWrapper>,
    children: [
      // Bare /edit_resume (Home mode chooser + navbar dropdown "Manual")
      // lands on the first builder step, forwarding any router state.
      {
        index: true,
        element: <EditResumeEntryRedirect />
      },
      ...editResumeChildRoutes
    ]
  },
  {
    path: '/karman_o_meter',
    element:
      <KarmanRouteProvider>
        <UniversalWrapper>
          <Navbar />
          <KarmanOMeter />
        </UniversalWrapper>
      </KarmanRouteProvider>
  },
  {
    path: '/karman_o_meter/results',
    element:
      <KarmanRouteProvider>
        <UniversalWrapper>
          <Navbar />
          <KarmanResultsPage />
        </UniversalWrapper>
      </KarmanRouteProvider>
  },
  {
    // Subphase 2A — QuickCraft workspace (visual drag & drop CV builder).
    // Clean placeholder page until Subphase 2D.
    path: '/quick_craft',
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <QuickCraft></QuickCraft>
      </UniversalWrapper>
  },
  {
    // Phase 3B — Sandhaan (VyaparSearch): full 2-column job-search & vault
    // skill-matching workspace (the Navbar brand morph to "Search." is unchanged).
    path: '/sandhaan',
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <SandhaanWorkspace></SandhaanWorkspace>
      </UniversalWrapper>
  },
  {
    // Subphase 2B — Master Profile Vault editor (Google-OAuth gated; the page
    // itself renders a sign-in prompt for guests).
    path: '/vault',
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <VaultPage></VaultPage>
      </UniversalWrapper>
  },
  // --- Phase 1: /create_resume → /edit_resume rename (never 404) ------------
  // Legacy bookmarks/links (and the bare <Navigate to="/edit_resume" replace />
  // redirect the route contract requires) land here and resolve to the
  // canonical editor routes — preserving the sub-path AND the router state
  // (loadResume handoffs, suggestedSkills, from...).
  {
    path: '/create_resume/*',
    element: <LegacyPathRedirect legacyPrefix='/create_resume' canonicalPrefix='/edit_resume' />
  },
  // --- Subphase 2A: legacy hyphenated path redirects (never 404) -----------
  {
    path: '/create-resume/*',
    element: <LegacyPathRedirect legacyPrefix='/create-resume' canonicalPrefix='/edit_resume' />
  },
  {
    path: '/karman-o-meter/*',
    element: <LegacyPathRedirect legacyPrefix='/karman-o-meter' canonicalPrefix='/karman_o_meter' />
  },
  {
    path: '/quick-craft/*',
    element: <LegacyPathRedirect legacyPrefix='/quick-craft' canonicalPrefix='/quick_craft' />
  },
  {
    path: "/*",
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <NotFound404></NotFound404>
      </UniversalWrapper>
  },
])
function App() {

  return (
    <>
      <RouterProvider router={router} />
      <ToastContainer
        className="no-print"
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
        toastClassName="!bg-moonwalker !text-white !rounded-2xl !border !border-gray-800 !font-[Braah_One] !text-[2.2vh] shadow-xl"
      />
    </>
  )
}

export default App
