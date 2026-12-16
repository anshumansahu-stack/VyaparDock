import React, { useContext } from 'react'
import { DataContext } from '../../../DataContext'
import Name from './HeaderComponents/Name'
import Phone from './HeaderComponents/Phone'
import Altphone from './HeaderComponents/Altphone'
import Email from './HeaderComponents/Email'
import Address from './HeaderComponents/Address'
import Github from './HeaderComponents/Github'
import Linkedin from './HeaderComponents/Linkedin'
import ColumnContainer from './HeaderContainers/ColumnContainer'
import Role from './HeaderComponents/Role'
import Organisation from './HeaderComponents/Organisation'

// Template-aware header wrapper — the split name/contact layout is shared by
// all three templates; only the framing rule & spacing change per template.
const Header = () => {
    const ctx = useContext(DataContext) || {}
    const template = ctx.selectedTemplate || 'classic'
    const wrapCls =
        template === 'modern'
            ? 'flex justify-between w-full min-h-[13cqw] break-inside-avoid border-b-[0.35cqw] border-[#0d9488] pb-[1.2cqw]'
            : template === 'minimal'
                ? 'flex justify-between w-full min-h-[16cqw] break-inside-avoid border-b border-slate-400 pb-[1.8cqw]'
                : 'flex justify-between w-full min-h-[15cqw] break-inside-avoid'
    return (
        <div className={wrapCls}>
            <ColumnContainer className='items-start'>
                <Name className='justify-start'/>
                <Role className='justify-start'/>
                <Organisation className='justify-start'/>
            </ColumnContainer>
            <ColumnContainer className='items-end'>
                <Phone className='justify-end'></Phone>
                <Altphone className='justify-end'/>
                <Email className='justify-end'/>
                <Address className='justify-end'/>
                <div className="flex justify-around gap-[2cqw] text-xs mt-1">
                    <Github className='justify-end'/>
                    <Linkedin className='justify-end'/>
                </div>
            </ColumnContainer>
        </div>
    )
}

export default Header