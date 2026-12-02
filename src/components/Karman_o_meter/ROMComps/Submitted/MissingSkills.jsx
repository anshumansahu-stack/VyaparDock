import React from 'react'
import { useContext } from 'react'
import Tag from '../ROMAuxilliaries/Tag'
import TagContainer from '../ROMAuxilliaries/TagContainer'
import { ROMContext } from '../../ROMContext'

const MissingSkills = () => {
  const { analysis } = useContext(ROMContext)
  const missingSkills = analysis?.missing_skills || []

    return (
    <div className='flex flex-col items-start justify-start w-full gap-3'>
      <p className='text-xl md:text-2xl text-white font-[Archivo_Black]'>Missing Skills:</p>
      <TagContainer>
        {missingSkills.length > 0 ? (
          missingSkills.map((skill, index) => (
            <Tag key={index} name={skill} />
          ))
        ) : (
          <Tag name="No missing skills found" />
        )}
      </TagContainer>
    </div>
  )
}

export default MissingSkills