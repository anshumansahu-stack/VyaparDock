import { useContext } from 'react'
import { useFieldArray } from 'react-hook-form'
import TextEntry from '../../../FormElements/EntryFields/TextEntry'
import MainForm from '../../../FormElements/Containers/MainForm'
import FormTitle from '../../../FormElements/FormAuxiliaries/FormTitle'
import { DataContext } from '../../../DataContext'
import ObjectContainer from '../../../FormElements/Containers/ObjectContainer'
import FormDiv from '../../../FormElements/Containers/FormDiv'
import AddNewButton from '../DynamicAdditionTools/AddNewButton'
import RemoveButton from '../DynamicAdditionTools/RemoveButton'
import EnhanceOneLinerButton from '../EnhanceOneLinerButton'

const AchievementsAndCertifications = () => {
  const { methods, onSubmit, } = useContext(DataContext)

  const { fields, append, remove } = useFieldArray({
    control: methods.control,
    name: "achievementsandcertifications"
  })

  const handleRemove = (index) => {
        methods.setValue(`achievementsandcertifications.${index}.achtitle`, '');
        methods.setValue(`achievementsandcertifications.${index}.achdesc`, '');
    };

  return (
    <MainForm onSubmit={methods.handleSubmit(onSubmit)}>

      <FormTitle title="Achievements and Certifications"></FormTitle>

      {fields.map((field, index) => {
        return ( // Main form logic
          <ObjectContainer key={field.id}>
            {/* Single-column slate glass card: achievement title stacks above
                its description — zero horizontal overflow in the 50/50 pane. */}
            <FormDiv>
              <TextEntry
                item={`achievementsandcertifications.${index}.achtitle`}
                placeholder='Enter Achievement:'
                register={methods.register}
                formState={methods.formState}
                control={methods.control}
                validation={{
                  required: "Achievement is required!",
                  maxLength: { value: 150, message: "Must be under 150 characters" },
                  pattern: {
                    value: /^[\p{L}0-9\s.,'&/()-]+$/u,
                    message: "Contains invalid characters"
                  }
                }}
              ></TextEntry>
              {/* FINAL v2.1 — the ONLY AI action on this card: a one-liner sharpener
                  placed directly above the description field (this card's fields are
                  placeholder-driven — there is no separate label row). */}
              <div className='flex w-full items-center'>
                <EnhanceOneLinerButton
                  apiSection='achievements'
                  formSection='achievementsandcertifications'
                  fieldKey='achdesc'
                  index={index}
                />
              </div>
              <TextEntry
                item={`achievementsandcertifications.${index}.achdesc`}
                placeholder='Describe your Achievement:'
                register={methods.register}
                formState={methods.formState}
                control={methods.control}
                validation={{
                  required: "Description is required!",
                  minLength: { value: 10, message: "Please provide more detail (at least 10 characters)" },
                  maxLength: { value: 300, message: "Must be under 300 characters" }
                }}
              />
              <RemoveButton handleRemove={handleRemove} remove={remove} index={index} className='self-end px-4 py-2 text-base' />
            </FormDiv>
          </ObjectContainer>
        );
      })}

      <AddNewButton
        title='Add New Achievement →'
        onClick={
          (e) => {
            e.preventDefault()
            append({ achtitle: undefined, achdesc: undefined })
          }
        }></AddNewButton>

    </MainForm>
  )
}

export default AchievementsAndCertifications