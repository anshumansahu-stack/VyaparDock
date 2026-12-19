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
import OneLineDescriptionBox from '../../../../common/OneLineDescriptionBox'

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
              {/* FINAL v2.1 — reusable one-liner box: crisp single-line input +
                  integrated ✨ Enhance One-Liner (refine-entry, enhance_oneliner)
                  + bounded 5-step undo (this card is placeholder-driven — no
                  separate label row). RHF contract preserved exactly. */}
              <OneLineDescriptionBox
                item={`achievementsandcertifications.${index}.achdesc`}
                control={methods.control}
                formState={methods.formState}
                validation={{
                  required: "Description is required!",
                  minLength: { value: 10, message: "Please provide more detail (at least 10 characters)" },
                  maxLength: { value: 300, message: "Must be under 300 characters" }
                }}
                placeholder='Describe your Achievement:'
                apiSection='achievements'
                fieldKey='achdesc'
                getEntry={() => methods.getValues(`achievementsandcertifications.${index}`)}
                onRefined={(patch) => {
                  Object.entries(patch).forEach(([key, value]) =>
                    methods.setValue(`achievementsandcertifications.${index}.${key}`, value, { shouldDirty: true, shouldTouch: true })
                  )
                  try {
                    localStorage.setItem('vyapardock_resume_cache', JSON.stringify(methods.getValues()))
                  } catch {
                    // storage may be unavailable; ignore
                  }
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