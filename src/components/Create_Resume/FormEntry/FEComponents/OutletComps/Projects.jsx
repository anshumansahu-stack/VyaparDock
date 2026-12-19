import { useContext, useEffect } from 'react'
import { useFieldArray, useWatch } from 'react-hook-form'
import FormLabel from '../../../FormElements/FormAuxiliaries/FormLabel'
import TextEntry from '../../../FormElements/EntryFields/TextEntry'
import FormDiv from '../../../FormElements/Containers/FormDiv'
import FormSubDiv from '../../../FormElements/Containers/FormSubDiv'
import MainForm from '../../../FormElements/Containers/MainForm'
import FormTitle from '../../../FormElements/FormAuxiliaries/FormTitle'
import DateEntry from '../../../FormElements/EntryFields/DateEntry'
import { DataContext } from '../../../DataContext'
import TextAreaEntry from '../../../FormElements/EntryFields/TextAreaEntry'
import ObjectContainer from '../../../FormElements/Containers/ObjectContainer'
import AddNewButton from '../DynamicAdditionTools/AddNewButton'
import RemoveButton from '../DynamicAdditionTools/RemoveButton'
import IsCurrentCheckerButton from '../../../FormElements/FormAuxiliaries/IsCurrentCheckerButton'
import TagInput from '../../../FormElements/EntryFields/TagInput'
import DescriptionContainer from '../../../FormElements/Containers/DescriptionContainer'
import GarudFieldButton from '../GarudFieldButton'
import EntryRefineBar from '../EntryRefineBar'

// Why did i use useWatch and useFieldArray right here, whilst the rest of the form logic is imported from datacontext from create_resume?
// 
const Projects = () => {
    const { methods, onSubmit } = useContext(DataContext)

    const { fields, append, remove } = useFieldArray({
        control: methods.control,
        name: "projects"
    })

    // Whats a nested state and why it happened here?
    // state updation: when i checked the box, useEffect set the endDate value to present.
    // after that as the value changes, methods.watch() creates a new array reference of the same because some data was changed.
    // useEffect runs again to evaluate the entire card layout.
    // This process keeps going on again and again that disabling the endDate is not achieved. 
    // useWatch() hook fixes the same.

    const watchAllProjects = useWatch({ // handling nested states
        control: methods.control,
        name: "projects"
    }) || [];
    //Just in case there is novalue being recorded by experiences, the initial value will be an empty array.


    useEffect(() => {
        // Loop through your form entries in memory
        watchAllProjects.forEach((exp, index) => {
            if (!methods.getValues(`projects.${index}`)) return; // If no indices found then return

            if (exp?.isCurrent) { //isCurrent is the item boolean for the checkbox
                if (methods.getValues(`projects.${index}.endDate`) !== "Present") { //Avoiding infinite render loops, when its anything other than Present basically.
                    methods.clearErrors(`projects.${index}.endDate`); // Clear any residual errors
                    methods.setValue(`projects.${index}.endDate`, "Present");
                }
            } else {
                // If unchecked, clear it back out
                if (methods.getValues(`projects.${index}.endDate`) === "Present") {
                    methods.setValue(`projects.${index}.endDate`, "");
                }
            }
        });
    }, [watchAllProjects, methods]);

    useEffect(() => { //Initiation UseEffect
        const currentProjects = methods.getValues("projects"); // Temp variable for avoiding Strictmode.

        if (!currentProjects || currentProjects.length === 0) {
            append({
                projecttitle: undefined,
                startDate: undefined,
                endDate: undefined,
                projectdescription: undefined,
                skillstack: []
            });
        }

    }, [fields, append, methods]);

    const handleRemove = (index) => {
        methods.setValue(`projects.${index}.projecttitle`, '');
        methods.setValue(`projects.${index}.startDate`, '');
        methods.setValue(`projects.${index}.endDate`, '');
        methods.setValue(`projects.${index}.projectdescription`, '');
        methods.setValue(`projects.${index}.skillstack`, []);
        methods.setValue(`projects.${index}.isCurrent`, false);
    };

    // fields tracks my active form blocks in the add experience. The problem is when it loads, its an empty list.
    // Result: A completely blank form renders in the UI, We dont want that. We use useEffect to avoid that, as follows:
    // Whenever a fields array is empty, automatically append a blank experience block. Thats as a side effect.

    // map: iterates through the fields one item at a time. For every item it goes through, It stamps a complete copy of ObjectContainer with all input rows in it.

    return (
        <MainForm onSubmit={methods.handleSubmit(onSubmit)}>
            {/* //FormProvider is imported here itself */}
            <FormTitle title="Projects"></FormTitle>

            {fields.map((field, index) => {

                //watch the checkbox for the render first, if rendered, check whether the value exists or is undefined, if undefined, set false else true.
                const isCurrentJob = watchAllProjects[index]?.isCurrent || false;

                return ( // Main form logic
                    <ObjectContainer key={field.id}>
                        {/* Subphase 2E — per-entry granular AI refinement (Detailed | Moderate | Brief). */}
                        <EntryRefineBar apiSection='projects' formSection='projects' index={index} variant='triple' />
                        {/* Single-column slate glass card: every project field flows in one
                            logical top-to-bottom order inside a single FormDiv — the legacy
                            split left/right FormDiv columns are gone. */}
                        <FormDiv>
                            <FormSubDiv>
                                <FormLabel label="Project Title:"></FormLabel>
                                <TextEntry
                                    item={`projects.${index}.projecttitle`}
                                    placeholder='Enter Project Title'
                                    register={methods.register}
                                    formState={methods.formState}
                                    control={methods.control}
                                    validation={{
                                        required: "Project title is required",
                                        maxLength: { value: 100, message: "Must be under 100 characters" },
                                        pattern: {
                                            value: /^[\p{L}0-9\s.,'&/()-]+$/u,
                                            message: "Contains invalid characters"
                                        }
                                    }}
                                ></TextEntry>
                            </FormSubDiv>
                            <FormSubDiv>
                                <FormLabel label="Start Date:"></FormLabel>
                                <DateEntry
                                    item={`projects.${index}.startDate`}
                                    placeholder='dd-mm-yyyy'
                                    register={methods.register}
                                    formState={methods.formState}
                                    control={methods.control}
                                    validation={{
                                        required: "Start date is required",
                                        validate: (val) => new Date(val) <= new Date() || "Date cannot be in future"
                                    }}
                                ></DateEntry>
                            </FormSubDiv>
                            <FormSubDiv>
                                <IsCurrentCheckerButton item={`projects.${index}.isCurrent`} register={methods.register} value='I am Currently working on this project' />
                            </FormSubDiv>
                            <FormSubDiv>
                                <FormLabel label="End Date:" ></FormLabel>
                                <DateEntry
                                    item={`projects.${index}.endDate`}
                                    placeholder='dd-mm-yyyy'
                                    register={methods.register}
                                    disabled={isCurrentJob}
                                    formState={methods.formState}
                                    control={methods.control}
                                    validation={{
                                        required: !isCurrentJob ? "End date is required" : false,
                                        validate: (value) => {
                                            // "Present"/isCurrent bypasses the end-date comparison entirely.
                                            if (isCurrentJob || value === "Present" || !value) return true;
                                            // Compare against THIS project's own start date (was
                                            // wrongly reading experiences.${index}.startDate).
                                            const start = methods.getValues(`projects.${index}.startDate`);
                                            if (!start) return true;
                                            return new Date(value) > new Date(start) || "Must be after start date";
                                        }
                                    }}
                                />
                            </FormSubDiv>
                        </FormDiv>

                        <DescriptionContainer>
                            <div className='flex w-full flex-wrap items-center gap-3'>
                                <FormLabel label="Project Description:" ></FormLabel>
                                <GarudFieldButton
                                    sectionKey='projects'
                                    fieldKey='projectdescription'
                                    sectionLabel='Projects'
                                    index={index}
                                />
                            </div>
                            <TextAreaEntry
                                item={`projects.${index}.projectdescription`}
                                placeholder='Describe your project in 1-2 lines...'
                                childclassName='h-30'
                                register={methods.register}
                                formState={methods.formState}
                                control={methods.control}
                                validation={{
                                    minLength: { value: 10, message: "Please provide at least a short description" },
                                    maxLength: { value: 500, message: "Must be under 500 characters" }
                                }}
                            ></TextAreaEntry>
                        </DescriptionContainer>

                        <FormSubDiv>
                            <FormLabel label="Skill Stack Used:" ></FormLabel>

                            <TagInput
                                item={`projects.${index}.skillstack`}
                                methods={methods}
                                validation={{ required: "Atleast One key is Mandatory!" }}
                                placeholder='Type a tool (e.g. React) and press comma...'
                            />
                        </FormSubDiv>
                        {fields.length > 1 && <RemoveButton handleRemove={handleRemove} remove={remove} index={index} className='self-end px-4 py-2 text-base' />}
                    </ObjectContainer>
                ); // Clean return closure
            })} {/* Clean loop closure (No loose parenthesis or dangling braces) */}

            <AddNewButton
                title='Add New Project →'
                onClick={
                    (e) => {
                        e.preventDefault();
                        append({
                            projecttitle: undefined,
                            startDate: undefined,
                            endDate: undefined,
                            projectdescription: undefined,
                            skillstack: []
                        })
                    }
                }></AddNewButton>
        </MainForm>
    )
}

export default Projects