import React from 'react'
import CTA2 from '../../buttons/CTA2'
import resumebg from '../../../assets/resume_review.jpg'
import Headline from '../Containers/Headline'

const Social_media = () => {
    return (
        <div style={{ backgroundImage: `url(${resumebg})`, backgroundSize: 'cover', backgroundPosition: 'center' }} className=' flex flex-col justify-center items-center gap-5 h-1/2 w-full rounded-[15px]'>
            <Headline text='Not Confident in your Resume?'/>
            <CTA2 name="Get Reviews from our Members →"></CTA2>
        </div>
    )
}

export default Social_media
