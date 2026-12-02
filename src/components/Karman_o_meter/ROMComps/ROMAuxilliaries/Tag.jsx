import React from 'react'

const Tag = (props) => {
  return (
    <div className='bg-white/20 hover:bg-white/40 min-w-0 min-h-[32px] border border-white px-3 py-1.5 rounded-full text-white font-[Braah_One] text-sm md:text-base truncate'>
        {props.name}
    </div>
  )
}

export default Tag