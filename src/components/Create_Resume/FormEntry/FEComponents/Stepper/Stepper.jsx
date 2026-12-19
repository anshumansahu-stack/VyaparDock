import { useContext, useEffect } from 'react'
import Swal from 'sweetalert2'
import { useNavigate, useLocation } from 'react-router'
import { DataContext } from '../../../DataContext'
import { collectPendingGarudEntries } from '../aiDraftUtils'
import NextButton from './Buttons/NextButton'
import PrevButton from './Buttons/PrevButton'
import SubmitButton from './Buttons/SubmitButton'
import ClearButton from './Buttons/ClearButton'
import ClearCurrentButton from './Buttons/ClearCurrentButton'
import EditData from './Buttons/EditData'
import PrintPDF from './Buttons/PrintPDF'
import SaveToVaultButton from '../SaveToVaultButton'

const Stepper = () => {
  const navigate = useNavigate()
  const location = useLocation()

  const { methods, onSubmit, liveData, currentIndex, setCurrentIndex, FORM_STEPS, handleResetAllData, handleResetCurrentPage, downloadResume, completeFormValidation } = useContext(DataContext)

  const currentPath = location.pathname.split('/').pop()

  useEffect(() => {
    const calculatedIndex = FORM_STEPS.indexOf(currentPath)
    if (calculatedIndex !== -1) {
      setCurrentIndex(calculatedIndex)
    }
  }, [currentPath, setCurrentIndex])

  const isFirstStep = currentIndex === 0
  const isSecondLastStep = currentIndex === FORM_STEPS.length - 2
  const isLastStep = currentIndex === FORM_STEPS.length - 1

  const hasData = Object.keys(methods.watch()).length > 0

  const getFieldsForStep = (stepName) => {
    switch (stepName) {
      case 'personal_details':
        return ['firstname', 'lastname', 'currRole', 'currOrg', 'phone', 'altphone', 'email', 'github', 'linkedin', 'city', 'state', 'country', 'postalcode']
      case 'education':
        return ['education']
      case 'professional_experience':
        return ['experiences']
      case 'projects':
        return ['projects']
      case 'technical_skills':
        return ['technicalskills']
      case 'positions_of_responsibility':
        return ['responsibilities']
      case 'achievements_and_certifications':
        return ['achievementsandcertifications']
      default:
        return []
    }
  }

  const triggerResetPrompt = async () => {
    const confirmClear = await Swal.fire({
      title: "<strong>Are you sure you want to clear the form?</strong>",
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
      confirmButtonText: "Clear the form",
      cancelButtonText: "Nope, It was a mistake."
    })
    if (confirmClear.isConfirmed) {
      handleResetAllData();
      navigate('/create_resume/personal_details');
    }
  };

  const validateThisPage = async (fieldsToValidate) => {
    const isStepValid = await methods.trigger(fieldsToValidate)

    if (!isStepValid) {
      Swal.fire({
        title: '<strong>Whoops!</strong>',
        text: 'Invalid entries detected.',
        icon: 'error',
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        confirmButtonText: 'Got it!',
        confirmButtonColor: '#e11d48',
      });
    }
    return isStepValid
  }

  const handleNext = async () => {
    if (isLastStep) return;

    const fieldsToValidate = getFieldsForStep(FORM_STEPS[currentIndex])
    const nextPage= await validateThisPage(fieldsToValidate)
    if(!nextPage){
      return;
    }

    // Silently back up progress to localStorage before stepping: useBlocker no
    // longer intercepts internal builder navigation, so the cache must stay fresh.
    if (methods.formState.isDirty) {
      localStorage.setItem('vyapardock_resume_cache', JSON.stringify(liveData))
    }

    if (!isSecondLastStep && currentIndex + 1 < FORM_STEPS.length - 1) {
      navigate(`/create_resume/${FORM_STEPS[currentIndex + 1]}`)
    }
  }

  const handlePrev = () => {
    if (isLastStep) return;

    if (!isFirstStep) {
      // Silently back up progress to localStorage before stepping (see handleNext).
      if (methods.formState.isDirty) {
        localStorage.setItem('vyapardock_resume_cache', JSON.stringify(liveData))
      }
      navigate(`/create_resume/${FORM_STEPS[currentIndex - 1]}`)
    }
  }

  const handleFinalSubmit = async (formData) => {

    if (event) event.preventDefault();

    // Garud validation gate — block final submission while ANY Garud AI
    // generated entry is still 'pending' (explicit pending/accepted/rejected
    // statuses; review them in the 🦅 Garud popover or via Approve & Finalize).
    const pendingGarudEntries = collectPendingGarudEntries(methods.getValues());
    if (pendingGarudEntries.length > 0) {
      await Swal.fire({
        icon: 'warning',
        title: '<strong>🦅 Garud review pending</strong>',
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        html: `${pendingGarudEntries.length} Garud-generated entr${pendingGarudEntries.length === 1 ? 'y is' : 'ies are'} still <b>pending review</b>.<br/>Submission is blocked until every entry is explicitly <b>accepted</b> or <b>rejected</b>.<br/><br/>Open the 🦅 <b>Garud — The VyaparBot</b> popover to review them, or use <b>✓ Approve &amp; Finalize</b> to accept all.`,
        confirmButtonText: `<b>Got it!</b>`,
        confirmButtonColor: '#e11d48',
      });
      return;
    }

    const fieldsToValidate = getFieldsForStep(FORM_STEPS[currentIndex])

    const nextStep= await validateThisPage(fieldsToValidate)
    if(!nextStep){
      return;
    }

    const formValid = await completeFormValidation()

    if (formValid === true) {
      const confirmSubmit = await Swal.fire({
        title: "<strong>Confirm Submission</strong>",
        icon: "info",
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        html: `
    Are you sure you want to submit all form data?
  `,
        showCancelButton: true,
        focusConfirm: false,
        confirmButtonText: `
    <b>Sure!</b>
  `,
        confirmButtonAriaLabel: "Confirm Changes and submit your form",
        cancelButtonText: `
    <b>⟵ Edit Form</b>
  `,
        cancelButtonAriaLabel: "Go back and make changes to your form"
      });
      if (!confirmSubmit.isConfirmed) return;

      await Swal.fire({
        title: "<strong>Yippee!</strong>",
        html: `All Form Values Submitted Successfully.`,
        icon: "success",
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        confirmButtonText: `
    <b>Preview Full Resume ⟶</b>
  `,

      });
      onSubmit(formData);
      navigate('/create_resume/view_form');
    }

    else {
      await Swal.fire({
        icon: 'question',
        title: '<strong>You think you smart, huh?</strong>',
        color: 'white',
        customClass: {
          popup: 'bg-moonwalker',
          title: 'font-[Freeman] !text-[43px]',
          htmlContainer: 'font-[Braah_One]'
        },
        html: `Please complete all required fields on: ${formValid.join(', ')}.`,
        confirmButtonText: `
    <b>⟵ Edit Form</b>
  `,

      })
      console.log(formValid)
      const firstErrorSite = formValid[0].toLowerCase().replaceAll(' ', '_')
      navigate(`/create_resume/${firstErrorSite}`)
    }
  };

  const onKeyTap = (e) => {
    e.preventDefault();
    if (e.key === 'ArrowRight') {
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      handlePrev();
    } else if (e.key === 'Enter') {
      handleFinalSubmit();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }
      onKeyTap(e)
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentIndex, isSecondLastStep, isFirstStep, methods, FORM_STEPS])

  const handleEdit = () => {
    navigate('/create_resume/achievements_and_certifications')
  }

  return (
    <div className={'bg-white w-full min-h-1/20 rounded-b-2xl flex justify-center items-center p-2 relative print:hidden ' + (isLastStep ? 'gap-50' : 'gap-3')}>

      {!isLastStep && hasData && (
        <ClearCurrentButton onClick={handleResetCurrentPage} />
      )}

      {!isLastStep && !isFirstStep && <PrevButton onClick={handlePrev} />}

      {!isLastStep && (!isSecondLastStep ? (
        <NextButton onClick={handleNext} />
      ) : (
        <SubmitButton onClick={handleFinalSubmit} />
      ))}

      {!isLastStep && hasData && (
        <ClearButton onClick={triggerResetPrompt} />
      )}

      {isLastStep && (
        <EditData onClick={handleEdit} />
      )}
      {isLastStep && (
        <PrintPDF onClick={downloadResume} />
      )}
      {/* FINAL v2 — "Save to Vault (Max 10)" sits right next to the PDF
          download on the builder's final step. */}
      {isLastStep && (
        <SaveToVaultButton />
      )}

    </div>
  )
}

export default Stepper