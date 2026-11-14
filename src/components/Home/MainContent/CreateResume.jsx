import React from 'react'
import CTA2 from '../../buttons/CTA2'
import resumemakebg from '../../../assets/resume_making.jpg'
import Headline from '../Containers/Headline'
const CreateResume = () => {
    return (
        <div style={{ backgroundImage: `url(${resumemakebg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}  className='bg-purple-300 flex flex-col justify-center items-center h-1/2 w-full gap-5 rounded-[15px]'>
            <Headline text='The deadline is fast approaching.'/>
            <CTA2 className=" w-60!" name="Make a Resume Now →" path='/create_resume/personal_details'></CTA2>
        </div>
    )
}

export default CreateResume
