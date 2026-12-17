import React, { useState, useEffect, useRef } from 'react'
import { useForm, FormProvider } from "react-hook-form"
import { useLocation, useBlocker, useNavigate } from 'react-router'
import FormEntry from './FormEntry/FormEntry'
import PagePreview from './PagePreview/PagePreview'
import { DataContext } from './DataContext'
import Swal from 'sweetalert2'
import { toast } from 'react-toastify';
import AICopilotBar from './FormEntry/FEComponents/AICopilotBar'
import TemplateSwitcher from './PagePreview/TemplateSwitcher'
import { normalizeAiDraft } from './FormEntry/FEComponents/aiDraftUtils'

const RESUME_TEMPLATE_IDS = ['classic', 'modern', 'minimal']
// Components:
//One div containing Live resume score and form
// Another div containing page Preview

const CreateResume = () => {
  const FORM_STEPS = ['personal_details', 'education', 'professional_experience', 'projects', 'technical_skills', 'positions_of_responsibility', 'achievements_and_certifications', 'view_form']

  const [Data, setData] = useState({}) // These will be passed down as context.
  const [cache, setCache] = useState(() => localStorage.getItem('vyapardock_resume_cache'));

  // Phase 2 — AI Resume Studio state. Populated when a grounded AI draft
  // handoff (sessionStorage key 'vyapardock_ai_resume') arrives from the
  // Karman-o-meter results page.
  const [aiDraftMeta, setAiDraftMeta] = useState({ active: false, warnings: [], iteration: 1, jobDescription: '' })
  const [draftHistory, setDraftHistory] = useState([])

  // Phase 2 — Multi-template resume switcher. Persisted across reloads under
  // 'vyapardock_resume_template'; consumed by Page/TitleField/Separator/Header/
  // Skills through DataContext and applied as data-template on .papertoprint.
  const [selectedTemplate, setSelectedTemplateState] = useState(() => {
    try {
      const saved = localStorage.getItem('vyapardock_resume_template')
      return RESUME_TEMPLATE_IDS.includes(saved) ? saved : 'classic'
    } catch {
      return 'classic'
    }
  })
  const setSelectedTemplate = (templateId) => {
    if (!RESUME_TEMPLATE_IDS.includes(templateId)) return
    setSelectedTemplateState(templateId)
    try {
      localStorage.setItem('vyapardock_resume_template', templateId)
    } catch {
      // storage may be unavailable; ignore
    }
  }

  // Phase 4 — Garud (🦅 The VyaparBot) is a floating bottom-right FAB +
  // popover (AICopilotBar), so no top-bar visibility state lives here
  // anymore: the widget manages its own open/minimize state and auto-opens
  // exactly once on arrival from "Enhance using Garud" via the re-key mount
  // at the bottom of the JSX below (no effects required).
  const checkObjectEmpty = (cacheObject) => {
    for (const key in cacheObject) {
      if (Array.isArray(cacheObject[key]) && cacheObject[key].length != 0) {
        return false;
      }
      if (typeof cacheObject[key] === 'string' && cacheObject[key].trim() != '') {
        return false;
      }
    }
    return true;
  }
  useEffect(() => {
    
    
  }, [cache])
  

  const handleResetAllData = () => {
    //  Wipe out background browser memory storage
    localStorage.removeItem('vyapardock_resume_cache');
    // Phase 2: also drop any pending AI draft handoff + studio state.
    try { sessionStorage.removeItem('vyapardock_ai_resume') } catch { /* ignore */ }
    setAiDraftMeta({ active: false, warnings: [], iteration: 1, jobDescription: '' })
    setDraftHistory([])

    // Clear out the live React Hook Form state memory cache. 
    // Passing an empty object {} clears out every array matrix, checkbox, and text field instantly
    methods.reset({
      firstname: '',
      lastname: '',
      currRole: '',
      currOrg: '',
      phone: '',
      altphone: '',
      email: '',
      github: '',
      linkedin: '',
      city: '',
      state: '',
      country: '',
      postalcode: '',
      education: [],
      experiences: [],
      projects: [],
      technicalskills: [],
      responsibilities: [],
      achievementsandcertifications: []
    });

    // Reset the step index back to the beginning page
    setCurrentIndex(0);
    toast.info("All form fields reset to default.");
  };

  const getCachedData = async () => {
    try {
      // Phase 2: a grounded AI draft (sessionStorage 'vyapardock_ai_resume')
      // always takes priority over the manual-cache SweetAlert2 prompt, so the
      // form hydrates with the drafted CV on the very first render (no
      // empty-form flash).
      const aiRaw = sessionStorage.getItem('vyapardock_ai_resume')
      if (aiRaw) {
        const aiPayload = JSON.parse(aiRaw)
        const cleanDraft = normalizeAiDraft(aiPayload?.draft ?? aiPayload)
        localStorage.setItem('vyapardock_resume_cache', JSON.stringify(cleanDraft))
        setAiDraftMeta({
          active: true,
          warnings: Array.isArray(aiPayload?.warnings)
            ? aiPayload.warnings.filter((w) => typeof w === 'string')
            : [],
          iteration:
            typeof aiPayload?.iteration === 'number' && aiPayload.iteration >= 1
              ? Math.floor(aiPayload.iteration)
              : 1,
          jobDescription:
            typeof aiPayload?.job_description === 'string' ? aiPayload.job_description : '',
        })
        setDraftHistory([cleanDraft])
        toast.success('Garud has drafted your CV into the builder. 🦅')
        return cleanDraft
      }
      const saved = localStorage.getItem('vyapardock_resume_cache')
      const parsedData = saved ? JSON.parse(saved) : {}
      if (!checkObjectEmpty(parsedData)) { //not empty
        const loadConfirmation = await Swal.fire({
          title: "<strong>Hey, Ive got somethin!</strong>",
          text: "Load Previous Resume progress save?",
          color: 'white',
          customClass: {
            popup: 'bg-moonwalker',
            title: 'font-[Freeman] !text-[43px]',
            htmlContainer: 'font-[Braah_One]'
          },
          icon: "info",
          showCancelButton: true,
          confirmButtonText: `
    <b>⟵ Load Form</b>
  `,
          cancelButtonText: `
    <b> Start new ⟶</b>
  `,
        })
        if (loadConfirmation.isConfirmed) {
          toast.success("Progress restored successfully.");
          return parsedData
        }
        if (loadConfirmation.dismiss === Swal.DismissReason.cancel) { // **
          const confirmClear = await Swal.fire({
            title: "<strong>Are you sure?</strong>",
            text: "You won't be able to revert this!",
            icon: "warning",
            color: 'white',
            customClass: {
              popup: 'bg-moonwalker',
              title: 'font-[Freeman] !text-[43px]',
              htmlContainer: 'font-[Braah_One]'
            },
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "No, Ill go from here"
          })
          if (confirmClear.isConfirmed) {
            handleResetAllData()
            return {}
          }
          return parsedData
        }
        return parsedData // If clicked outside the box/ pressed esc
      }
      return {} // debug
    } catch (e) {
      toast.error("Failed to parse local storage.");
      return {}
    }
  } // For local reloads, globally backend is required

  const handleResetCurrentPage = async () => {
    const currentStepName = FORM_STEPS[currentIndex];
    if (!currentStepName) return;

    const confirmClear = await Swal.fire({
      title: "<strong>Are you sure you want to clear this page?</strong>",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      color: 'white',
      customClass: {
        popup: 'bg-moonwalker',
        title: 'font-[Freeman] !text-[43px]',
        htmlContainer: 'font-[Braah_One]'
      },
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Nope, It was a mistake."
    })
    if (!confirmClear.isConfirmed) return;

    const updatedData = { ...methods.getValues() };

    if (currentStepName === 'personal_details') {
      const personalKeys = ['firstname', 'lastname', 'currRole', 'currOrg', 'phone', 'altphone', 'email', 'github', 'linkedin', 'city', 'state', 'country', 'postalcode'];
      personalKeys.forEach(key => updatedData[key] = '');
    } else {
      const stepToDataKey = {
        'education': 'education',
        'professional_experience': 'experiences',
        'projects': 'projects',
        'technical_skills': 'technicalskills',
        'positions_of_responsibility': 'responsibilities',
        'achievements_and_certifications': 'achievementsandcertifications'
      };

      const dataKey = stepToDataKey[currentStepName];
      if (dataKey) {
        updatedData[dataKey] = []; // Clear the array
      }
    }

    // Force React Hook Form to update
    methods.reset(updatedData);

    // Sync to local storage
    localStorage.setItem('vyapardock_resume_cache', JSON.stringify(updatedData));
    toast.info("Form reset to default.");
  };

  const methods = useForm({
    defaultValues: getCachedData, // This is an async function now, and invoking it like getCachedData() will return a promise thatll crash the code.
    mode: 'onChange'
  })// Default values loaded from recent cached data

  const { formState: { isDirty } } = methods; // or useForm()

  useEffect(() => {
    const handleBeforeUnload = (e) => { // This is the 'Leave Site?' Warning.
      // Only trigger if there are unsaved changes
      if (!isDirty) return;

      e.preventDefault();
      e.returnValue = ''; // requirement for modern browsers to show the prompt
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const liveData = methods.watch() //This will watch the livedata of the form

  // The "Unsaved Changes" save prompt should only guard EXITS from the Resume
  // Builder — step-to-step navigation (Next -> / <- Prev) inside /create_resume
  // or /create-resume must never pop the modal. Progress is instead backed up
  // silently to localStorage by Stepper.handleNext / handlePrev.
  const isResumeBuilderPath = (pathname) =>
    pathname.startsWith('/create_resume') || pathname.startsWith('/create-resume');

  const blocker = useBlocker( // This is for asking the save prompt
    ({ currentLocation, nextLocation }) => {
      if (!isDirty) return false;
      if (currentLocation.pathname === nextLocation.pathname) return false;
      // Allow seamless step-to-step navigation inside the Resume Builder
      if (isResumeBuilderPath(currentLocation.pathname) && isResumeBuilderPath(nextLocation.pathname)) {
        return false;
      }
      return true;
    }
  );

  
  useEffect(() => {
    if (blocker.state === "blocked") {
      if(!cache || checkObjectEmpty(cache)){
        blocker.proceed()
      }
      else{
        Swal.fire({
        title: 'Unsaved Changes',
        text: 'Do you want to save your changes before leaving?',
        icon: 'warning',
        showDenyButton: true,
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        showCancelButton: true,
        confirmButtonText: 'Save',
        denyButtonText: "Don't save",
        cancelButtonText: 'Stay',
      }).then(async (result) => {
        if (result.isConfirmed) {
          await localStorage.setItem('vyapardock_resume_cache', JSON.stringify(liveData))
          blocker.proceed(); // Save and navigate
          toast.success('Progress saved successfully!')
        } else if (result.isDenied) {
          await localStorage.removeItem('vyapardock_resume_cache');
          blocker.proceed(); // remove and navigate
        } else if (result.dismiss === Swal.DismissReason.cancel) {
          blocker.reset(); // dont go anywhere
        }
      });
    }
      }
  }, [blocker, isDirty]);

  // useEffect(() => { // REMOVE THIS ON TESTING SAVE STATE
  //   // Only save if there is actually data populated to prevent overwriting with nothing
  //   if (Object.keys(liveData).length > 0) {
  //     localStorage.setItem('vyapardock_resume_cache', JSON.stringify(liveData))
  //   }
  // }, [liveData]) // As a side effect of change the data will be written locally onto cache

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, touchedFields }, // added touchedFields to prevent new field addition error
    clearErrors
  } = methods


  const [currentIndex, setCurrentIndex] = useState(0)

  const onSubmit = (EnteredData) => {
    setData(EnteredData)
    console.log("Final payload dispatched:", EnteredData)
    localStorage.removeItem('vyapardock_resume_cache')
  }

  const location = useLocation()
  const isViewForm = location.pathname.endsWith('/view_form')
  const navigate = useNavigate()

  // Karman-o-meter handoff: suggested skills arrive via router state.
  const suggestedSkills = Array.isArray(location.state?.suggestedSkills)
    ? location.state.suggestedSkills.filter((s) => typeof s === 'string' && s.trim() !== '')
    : []
  const [showSuggestedBanner, setShowSuggestedBanner] = useState(suggestedSkills.length > 0)
  const [bannerClosing, setBannerClosing] = useState(false)
  const bannerTimer = useRef(null)
  useEffect(() => () => clearTimeout(bannerTimer.current), [])
  const dismissSuggestedBanner = () => {
    setBannerClosing(true)
    clearTimeout(bannerTimer.current)
    bannerTimer.current = setTimeout(() => {
      setShowSuggestedBanner(false)
      setBannerClosing(false)
    }, 150)
  }

  const [isPrinting, setIsPrinting] = useState(false)

  const triggerPrint = () => {
    const element = document.querySelector('.papertoprint');
    if (!element) return;

    element.scrollTop = 0;

    // Temporarily rename the document so the browser defaults to
    // "FirstName_LastName.pdf" when the user picks "Save as PDF" in the
    // print dialog. Restored once printing finishes.
    const originalTitle = document.title;
    document.title = `${liveData?.firstname || 'VyaparDock'}_${liveData?.lastname || 'Resume'}`;

    setIsPrinting(true);

    let settled = false;
    let fallbackTimer = null;
    const finishPrint = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener('afterprint', finishPrint);
      clearTimeout(fallbackTimer);
      document.title = originalTitle; // restore the clean tab title
      setIsPrinting(false);
    };

    window.addEventListener('afterprint', finishPrint, { once: true });
    // Safety fallback for browsers/environments where `afterprint` never fires.
    fallbackTimer = setTimeout(finishPrint, 60000);

    // Native vector print pipeline → 100% selectable, ATS/OCR-parseable text.
    window.print();

    toast.info('Print dialog opened — choose "Save as PDF" for a text-selectable, ATS-friendly resume.');
  };

  // Garud (🦅) pre-print tip — dark-themed SweetAlert2 (bg-moonwalker, matching
  // every other dialog in the builder) that arms the user on Save-as-PDF +
  // 100% scale; confirming fires the native vector print pipeline.
  const showGarudPrintTip = async () => {
    const result = await Swal.fire({
      title: "<strong>🦅 Print Tip from Garud</strong>",
      html: `In the print dialog, choose <b>'Save as PDF'</b> and ensure <b>Scale is set to 100% (Default)</b> for crisp A4 margins.`,
      icon: "info",
      color: 'white',
      customClass: {
        popup: 'bg-moonwalker',
        title: 'font-[Freeman] !text-[43px]',
        htmlContainer: 'font-[Braah_One]'
      },
      showCancelButton: true,
      confirmButtonText: `<b>Print / Save PDF →</b>`,
      cancelButtonText: `<b>Cancel</b>`,
    });
    if (result.isConfirmed) {
      // Wait 150ms so the modal DOM fully unmounts before window.print() —
      // belt-and-braces with the .swal2-container @media print hiding rule,
      // guaranteeing no SweetAlert2 watermark leaks into the printed PDF.
      await new Promise((r) => setTimeout(r, 150));
      triggerPrint();
    }
  };

  const downloadResume = () => {
    // Guarantee exactly ONE full-scale .papertoprint sheet prints: on builder
    // routes the live PagePreview copy is .no-print, so jump to the clean
    // view_form sheet first and surface the Garud tip once it mounts — the
    // confirmed window.print() then always targets the clean sheet.
    if (!isViewForm) {
      toast.info('Opening the printable resume sheet…')
      navigate('/create_resume/view_form')
      setTimeout(showGarudPrintTip, 500)
      return
    }
    showGarudPrintTip()
  };

  // /view_form top bar — send the freshly exported resume straight back to
  // the auditor for a Karman score re-check against the JD.
  const reAuditInKarman = () => {
    toast.info('Upload your newly saved PDF to verify your updated Karman score!')
    navigate('/karman-o-meter')
  };

  const completeFormValidation = async () => {
    const fieldsToValidate = [
      'firstname', 'lastname', 'phone', 'email',
      'education', 'experiences', 'projects',
      'technicalskills', 'responsibilities', 'achievementsandcertifications'
    ];

    await methods.trigger(fieldsToValidate);// complete trigger

    const activeErrors = methods.formState.errors;// find errors

    const personalValidationFields = ['firstname', 'lastname', 'phone', 'email']// Check this whenever you create a new field

    const dataKeyToPageName = {
      'firstname': 'Personal Details',
      'lastname': 'Personal Details',
      'phone': 'Personal Details',
      'email': 'Personal Details',
      'education': 'Education',
      'experiences': 'Professional Experience',
      'projects': 'Projects',
      'technicalskills': 'Technical Skills',
      'responsibilities': 'Positions of Responsibility',
      'achievementsandcertifications': 'Achievements and Certifications'
    };

    const brokenPages = new Set(); // Set data structure to prevent duplicates like multiple errors in personal details

    fieldsToValidate.forEach(key => {
      // Standard React Hook Form validation errors registered by the DOM
      console.log('key', key)
      if (activeErrors && activeErrors[key]) {
        const pageName = dataKeyToPageName[key];
        if (pageName) brokenPages.add(pageName);
      }

      // Deep Content check for un-rendered, blank, or ghost array data entries
      const rawValue = methods.getValues(key);
      console.log('rawValue payload:', rawValue)
      if (Array.isArray(rawValue)) { //checks whether the rawValue is an array or not, using Array object in javascript
        rawValue.forEach(item => {
          if (item && typeof item === 'object') {

            if (key === 'education') {
              // Mirrors Education.jsx field rules: studyboard is OPTIONAL (bachelors
              // degrees have no board), and endDate/cgpa are only required while the
              // entry is NOT marked isCurrent (the effect stores "Present" + skips CGPA).
              const isOrgBlank = !item.organisation || (typeof item.organisation === 'string' && !item.organisation.trim());
              const isstDBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isDegreeBlank = !item.degree || (typeof item.degree === 'string' && !item.degree.trim());
              const isEndDateRequiredAndBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isCgpaRequiredAndBlank = !item.isCurrent && (!item.cgpa || (typeof item.cgpa === 'string' && !item.cgpa.trim()));

              if (isOrgBlank || isstDBlank || isDegreeBlank || isEndDateRequiredAndBlank || isCgpaRequiredAndBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'experiences') {
              const isJobTitleBlank = !item.jobtitle || (typeof item.jobtitle === 'string' && !item.jobtitle.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isJobStateBlank = !item.jobstate || (typeof item.jobstate === 'string' && !item.jobstate.trim());
              const isEmployerBlank = !item.employer || (typeof item.employer === 'string' && !item.employer.trim());
              // endDate is optional while the entry is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isJobCityBlank = !item.jobcity || (typeof item.jobcity === 'string' && !item.jobcity.trim());
              const isJobDescBlank = !item.jobdescription || (typeof item.jobdescription === 'string' && !item.jobdescription.trim());

              if (isJobTitleBlank || isStartDateBlank || isJobStateBlank || isEmployerBlank || isEndDateBlank || isJobCityBlank || isJobDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'projects') {
              const isProjTitleBlank = !item.projecttitle || (typeof item.projecttitle === 'string' && !item.projecttitle.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              // endDate is optional while the project is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isProjDescBlank = !item.projectdescription || (typeof item.projectdescription === 'string' && !item.projectdescription.trim());
              const isSkillStackEmpty = !item.skillstack || item.skillstack.length === 0;

              if (isProjTitleBlank || isStartDateBlank || isEndDateBlank || isProjDescBlank || isSkillStackEmpty) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'technicalskills') {
              const isCategoryBlank = !item.category || (typeof item.category === 'string' && !item.category.trim());
              const isSkillListEmpty = !item.skillList || item.skillList.length === 0;
              if (isCategoryBlank || isSkillListEmpty) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'responsibilities') {
              const isPositionBlank = !item.position || (typeof item.position === 'string' && !item.position.trim());
              const isStartDateBlank = !item.startDate || (typeof item.startDate === 'string' && !item.startDate.trim());
              const isOrganisationBlank = !item.organisation || (typeof item.organisation === 'string' && !item.organisation.trim());
              // endDate is optional while the entry is marked isCurrent ("Present" is auto-stored)
              const isEndDateBlank = !item.isCurrent && item.endDate !== 'Present' && (!item.endDate || (typeof item.endDate === 'string' && !item.endDate.trim()));
              const isPosDescBlank = !item.posdescription || (typeof item.posdescription === 'string' && !item.posdescription.trim());

              if (isPositionBlank || isStartDateBlank || isOrganisationBlank || isEndDateBlank || isPosDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

            if (key === 'achievementsandcertifications') {
              const isAchTitleBlank = !item.achtitle || (typeof item.achtitle === 'string' && !item.achtitle.trim());
              const isAchDescBlank = !item.achdesc || (typeof item.achdesc === 'string' && !item.achdesc.trim());

              if (isAchTitleBlank || isAchDescBlank) {
                brokenPages.add(dataKeyToPageName[key]);
              }
            }

          }
        });
      }
      if (typeof rawValue === 'string') {
        if (personalValidationFields.indexOf(key) != -1) {
          const isPFFieldBlank = !rawValue || (typeof rawValue === 'string' && !rawValue.trim());
          if (isPFFieldBlank) {
            brokenPages.add(dataKeyToPageName[key])
          }
        }
      }
      console.log('brokenpages:', brokenPages)
    });

    const invalidPagesList = Array.from(brokenPages);

    if (invalidPagesList.length === 0) {
      return true;
    } else {
      return invalidPagesList;
    }
  };
  return (
    <DataContext.Provider value={{
      Data,
      setData,
      liveData,
      methods,
      onSubmit,
      currentIndex,
      setCurrentIndex,
      FORM_STEPS,
      totalSteps: FORM_STEPS.length,
      handleResetAllData,
      handleResetCurrentPage,
      isPrinting,
      setIsPrinting,
      downloadResume,
      completeFormValidation,
      selectedTemplate,
      setSelectedTemplate,
      draftHistory,
      setDraftHistory
    }}>
      {/* Phase 4 — leak-free dark slate-teal backdrop. On desktop the shell
          is viewport-locked: 100vh minus the ~4.56rem <Navbar /> (5rem budget)
          with overflow hidden, so the page never extends downward and no
          gradient leaks below the fold — only the inner form body and the
          inner preview paper scroll. create-resume-shell keeps the A4 print
          reset in src/index.css intact. */}
      {/* On /view_form the shell switches to a natural document-scroll mode
          (min-h-screen + overflow-y-auto, no viewport lock) so the A4 sheet
          is never clipped top/bottom; all builder routes keep the original
          viewport-locked 50/50 workspace classes untouched. */}
      <div className={"create-resume-shell w-full box-border min-h-screen flex flex-col items-center bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] " + (isViewForm ? 'overflow-y-auto' : 'lg:min-h-0 lg:h-[calc(100vh-5rem)] lg:overflow-hidden')}>
        {showSuggestedBanner && (
          <div className={"animate-share-menu no-print w-[92%] mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-amber-100 " + (bannerClosing ? 'opacity-0 scale-95 transition-all duration-150 ease-out' : '')}>
            <span className="font-[Braah_One] text-sm md:text-base">💡 Skills suggested by Karman-o-meter — add these to your resume:</span>
            {suggestedSkills.map((skill, i) => (
              <span key={`${skill}-${i}`} className="rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs md:text-sm font-semibold">{skill}</span>
            ))}
            <button
              type="button"
              onClick={dismissSuggestedBanner}
              aria-label="Dismiss suggested skills banner"
              className="ml-auto rounded-full border border-white/20 px-3 py-1 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
            >
              ✕ Dismiss
            </button>
          </div>
        )}
        {/* /view_form Top Action Bar — two clean rows above the A4 sheet:
            Edit (left) + Re-Audit / Save PDF (right) on row 1, the
            TemplateSwitcher centered on its own dedicated row 2. no-print
            keeps the whole bar out of the PDF export. */}
        {isViewForm && (
          <div className="no-print w-full max-w-[794px] mx-auto px-2 sm:px-0 pt-4 pb-2 flex flex-col gap-3">
            {/* Row 1: navigation + export actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate('/create_resume/personal_details')}
                className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
              >
                ← Edit Form Data
              </button>
              {/* Right cluster: secondary re-audit action + primary PDF export */}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={reAuditInKarman}
                  className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white"
                >
                  🎯 Re-Audit in Karman-o-meter
                </button>
                <button
                  type="button"
                  onClick={downloadResume}
                  className="rounded-full border border-teal-400/50 bg-teal-500/25 px-4 py-1.5 text-xs md:text-sm font-bold text-teal-100 shadow-md shadow-teal-500/20 transition-all duration-200 ease-out hover:bg-teal-500/40 hover:text-white"
                >
                  Save PDF ↓
                </button>
              </div>
            </div>
            {/* Row 2: template switcher, centered on its own row */}
            <div className="flex items-center justify-center">
              <TemplateSwitcher />
            </div>
          </div>
        )}
        {/* Balanced 50/50 viewport-locked workspace: the 7-step FormEntry
            (left half) alongside the live TemplateSwitcher + full-scale
            PagePreview (right half). flex-1 min-h-0 locks the row inside
            the shell height; only the inner form body & preview paper
            scroll. The resume-content-row class lets @media print flatten
            this flex row so the A4 sheet is never width-compressed. */}
        <div className="resume-content-row flex-1 min-h-0 w-full max-w-[1600px] mx-auto px-4 sm:px-6 pb-4 pt-2 flex flex-col lg:flex-row gap-5">
          {isViewForm ? (
            <FormEntry></FormEntry>
          ) : (
            <>
              <FormEntry></FormEntry>
              <PagePreview></PagePreview>
            </>
          )}
        </div>
        {/* Floating Garud FAB + popover (fixed, out of flow — never pushes
            the layout down). Re-keyed on aiDraftMeta.active so it auto-opens
            exactly once on arrival from "Enhance using Garud" and resets to
            a closed orb after approve/reset. */}
        <AICopilotBar
          key={aiDraftMeta.active ? 'garud-active' : 'garud-idle'}
          methods={methods}
          aiDraftMeta={aiDraftMeta}
          setAiDraftMeta={setAiDraftMeta}
          draftHistory={draftHistory}
          setDraftHistory={setDraftHistory}
        />
      </div>
    </DataContext.Provider>
  )
}

export default CreateResume