import React, { useState } from 'react'
import { Controller } from 'react-hook-form'
import FormError from '../FormAuxiliaries/FormError'
import { toast } from 'react-toastify'
import { capitalizeTag, isValidTag, sanitizeSkillTagList } from '../../utils/tagUtils'

const TagInput = (props) => {
  const [inputValue, setInputValue] = useState('')

  return (
    <Controller
      name={props.item}
      control={props.methods.control}
      rules={props.validation || {}}
      render={({ field, fieldState }) => {

        // Extract exact live data parameters out of the Controller proxy stream natively
        const tags = field.value || [];

        // Error Handling Logic- fieldState Version
        const fieldError = fieldState.error;
        const isTouched = fieldState.isTouched;
        const hasGlobalErrors = props.methods.formState?.errors && Object.keys(props.methods.formState.errors).length > 0;
        const shouldShowError = !!fieldError && (isTouched || props.methods.formState?.isSubmitting || hasGlobalErrors);

        // isValidTag now comes from the shared tagUtils module (max 25 chars,
        // letters/numbers/basic symbols regex) — the single source of truth
        // also used by the sanitizer and the AI-draft normalizer.

        const removeTag = (tagToRemove) => {
          const updatedTags = tags.filter(tag => tag !== tagToRemove);
          field.onChange(updatedTags);
        }

        const processInput=()=>{
          // Every tag always starts with an uppercase first letter while
          // internal camelCase/acronyms are preserved ("fastAPI" -> "FastAPI").
          const cleanValue = capitalizeTag(inputValue.trim().replace(/,$/, ''))

            if (cleanValue) {
              if (tags.length >= 5) {
                toast.info("Maximum of 5 top skills allowed per project to optimize resume layout density.")
                setInputValue('')
                return
              }

              if (!isValidTag(cleanValue)) {
                toast.error('Invalid skill entry — max 25 characters, letters/numbers/basic symbols only.')
                setInputValue('')
                return
              }

              // Case-insensitive dedupe so "FastAPI" and "fastapi" never collide.
              if (!tags.some(tag => tag.toLowerCase() === cleanValue.toLowerCase())) {
                // Updates your parent context and localStorage backup synchronously
                field.onChange([...tags, cleanValue]);
              }
            }
            setInputValue('')
        }

        const handleKeyDown = (e) => {
          if (e.key === ',' || e.key ==='Enter') {
            e.preventDefault()
            processInput()
          }
          else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
            removeTag(tags[tags.length - 1])
          }
        }

        const handleBlur =()=>{
          processInput();
        }

        const handlePaste = (e) => {
          e.preventDefault()
          const pastedText = e.clipboardData.getData('text')
          const pastedTags = pastedText.split(',').map(t => t.trim()).filter(Boolean)
          let invalidalert = false

          let currentTags = [...tags]
          for (const tag of pastedTags) {
            if (currentTags.length >= 5) {
              toast.info("Maximum of 5 top skills allowed per project to optimize resume layout density.")
              break
            }
            // Pasted chunks are sanitized against the tag validation regex:
            // compound/invalid strings ("python, java", "react&redux") are
            // split into valid smaller tags, capitalized and deduplicated.
            const validParts = sanitizeSkillTagList(tag)
            if (validParts.length === 0) {
              if (!invalidalert) {
                toast.error("Some invalid skills are not pasted due to maximum character cap or the tag was invalid or empty.");
                invalidalert = true;
              }
              continue
            }
            for (const part of validParts) {
              if (currentTags.length >= 5) {
                toast.info("Maximum of 5 top skills allowed per project to optimize resume layout density.")
                break
              }
              if (!currentTags.some(existing => existing.toLowerCase() === part.toLowerCase())) {
                currentTags.push(part)
              }
            }
          }
          field.onChange(currentTags)
          setInputValue('')
        }

        return (
          // Full-width column wrapper: the horizontal chip row stays scrollable on
          // its own line while FormError renders cleanly BELOW the tag box.
          <div className="w-full flex flex-col gap-1">
            <div className={`w-full min-h-12.5 border border-solid p-2 rounded-md flex flex-nowrap overflow-x-auto no-scrollbar gap-2 items-center transition-colors duration-200 ${props.className || ""} ${!shouldShowError ? 'border-white bg-white/10' : 'border-red-600 bg-red-400/10'
              }`}>

              {/* Active Skill Chips  */}
              {tags.map((tag, tagIndex) => (
                <span
                  key={tagIndex}
                  className="flex items-center gap-1.5 bg-transparent border border-solid border-white/20 text-white shrink-0 font-[Braah_One] text-md px-2.5 py-1 rounded-md transition-colors hover:bg-white/10"
                  title={tag}
                >
                  {/* Your clean text ellipsis truncation tag wrapper element */}
                  <span className="max-w-[7ch] truncate block">
                    {tag}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="text-red-400 font-bold hover:text-red-300 text-xl focus:outline-none cursor-pointer shrink-0 ml-0.5"
                  >
                    ×
                  </button>
                </span>
              ))}

              {/* Inline Input Box Container */}
              {tags.length < 5 ? (
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  onBlur={handleBlur}
                  placeholder={tags.length === 0 ? props.placeholder : "Add more..."}
                  className="flex-1 bg-transparent text-white p-1 outline-none border-none placeholder:text-gray-400 min-w-30 shrink-0"
                />
              ) : (
                <span className="text-gray-400 italic px-2 font-sans text-xs shrink-0">
                  (5 skill limit reached)
                </span>
              )}
            </div>
            {shouldShowError && <FormError name={props.item} errors={props.methods.formState.errors} />}
          </div>
        );
      }}
    />
  )
}

export default TagInput
