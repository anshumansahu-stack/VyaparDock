import { useContext } from 'react'
import { useFieldArray } from 'react-hook-form'
import TextEntry from '../../../FormElements/EntryFields/TextEntry'
import TagInputNoLimit from '../../../FormElements/EntryFields/TagInputNoLimit'
import MainForm from '../../../FormElements/Containers/MainForm'
import FormTitle from '../../../FormElements/FormAuxiliaries/FormTitle'
import { DataContext } from '../../../DataContext'
import ObjectContainer from '../../../FormElements/Containers/ObjectContainer'
import FormDiv from '../../../FormElements/Containers/FormDiv'
import AddNewButton from '../DynamicAdditionTools/AddNewButton'
import RemoveButton from '../DynamicAdditionTools/RemoveButton'
import EntryRefineBar from '../EntryRefineBar'

const TechnicalSkills = () => {
  const { methods, onSubmit, } = useContext(DataContext)

  const { fields, append, remove } = useFieldArray({
    control: methods.control,
    name: "technicalskills"
  })

  const handleRemove = (index) => {
        methods.setValue(`technicalskills.${index}.category`, '');
        methods.setValue(`technicalskills.${index}.skillList`, []);
    };

  return (
    <MainForm onSubmit={methods.handleSubmit(onSubmit)}>

      <FormTitle title="Technical Skills"></FormTitle>

      {fields.map((field, index) => {
        return ( // Main form logic
          <ObjectContainer key={field.id}>
            {/* Subphase 2E — per-entry granular AI refinement (Enhance One-Liner). */}
            <EntryRefineBar apiSection='skills' formSection='technicalskills' index={index} variant='oneliner' />
            {/* Single-column slate glass card: category input stacks above
                the skill tag input — zero horizontal overflow in the 50/50 pane. */}
            <FormDiv>
              <TextEntry
                item={`technicalskills.${index}.category`}
                placeholder='Enter Tech Stack Category:'
                register={methods.register}
                control={methods.control}
                formState={methods.formState}
                validation={{ required: "Category is required!" }}
              ></TextEntry>
              <TagInputNoLimit
                item={`technicalskills.${index}.skillList`}
                methods={methods}
                validation={{
                  validate: (value) => (Array.isArray(value) && value.length > 0) || "Must contain at least 1 item!"
                }} // value is the actual data that is in my array, while Array is a global Object. The Array.length>1 is hence always true. value.length>0 refers to the total number of entries that are entered in the field.
                placeholder='Type a skill (e.g. React) and press comma...'
              />
              <RemoveButton handleRemove={handleRemove} remove={remove} index={index} className='self-end px-4 py-2 text-base' />
            </FormDiv>
          </ObjectContainer>
        );
      })}

      <AddNewButton
        title='Add New Tech Stack →'
        onClick={
          (e) => {
            e.preventDefault()
            append({ category: undefined, skillList: [] })
          }
        }></AddNewButton>

    </MainForm>
  )
}

export default TechnicalSkills