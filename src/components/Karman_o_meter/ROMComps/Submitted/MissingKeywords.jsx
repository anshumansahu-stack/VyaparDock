import React from 'react'
import { useContext } from 'react'
import Tag from '../ROMAuxilliaries/Tag'
import TagContainer from '../ROMAuxilliaries/TagContainer'
import { ROMContext } from '../../ROMContext'

const MissingKeywords = () => {
  const { analysis } = useContext(ROMContext)
  const missingKeywords = analysis?.missing_keywords || []

    return (
    <div className='flex flex-col items-start justify-start w-full gap-3'>
      <p className='text-xl md:text-2xl text-white font-[Archivo_Black]'>Missing Keywords:</p>
      <TagContainer>
        {missingKeywords.length > 0 ? (
          missingKeywords.map((keyword, index) => (
            <Tag key={index} name={keyword} />
          ))
        ) : (
          <Tag name="No missing keywords found" />
        )}
      </TagContainer>
    </div>
  )
}

export default MissingKeywords