import './App.css'
import React, { useState } from 'react'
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
import { ROMContext, normalizePrebuiltResume, readStoredPrebuiltResume } from './components/Karman_o_meter/ROMContext';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Provider shared by the /karman-o-meter and /karman-o-meter/results routes.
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
  // of /karman-o-meter after "Enter a New JD" keeps the live draft loaded.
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

// Child routes shared by /create_resume and the /create-resume handoff route.
const createResumeChildRoutes = [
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

// Landing on bare /create-resume (e.g. from the Karman-o-meter results page with
// suggestedSkills in location.state) forwards that state into the builder flow.
const CreateResumeEntryRedirect = () => {
  const location = useLocation()
  return <Navigate to="/create_resume/personal_details" replace state={location.state} />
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
    path: "/create_resume",
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <CreateResume></CreateResume>
      </UniversalWrapper>,
    children: createResumeChildRoutes
  },
  {
    path: '/karman-o-meter',
    element:
      <KarmanRouteProvider>
        <UniversalWrapper>
          <Navbar />
          <KarmanOMeter />
        </UniversalWrapper>
      </KarmanRouteProvider>
  },
  {
    path: '/karman-o-meter/results',
    element:
      <KarmanRouteProvider>
        <UniversalWrapper>
          <Navbar />
          <KarmanResultsPage />
        </UniversalWrapper>
      </KarmanRouteProvider>
  },
  {
    path: '/create-resume',
    element:
      <UniversalWrapper>
        <Navbar></Navbar>
        <CreateResume></CreateResume>
      </UniversalWrapper>,
    children: [
      {
        index: true,
        element: <CreateResumeEntryRedirect />
      },
      ...createResumeChildRoutes
    ]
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
