import React from 'react'

const UniversalWrapper = (props) => {
    return (
        <div style={{ background: 'linear-gradient(to left, #2c5364, #203a43, #0f2027)' }} className={'app-shell min-h-screen w-full flex flex-col items-center ' + (props.className || '')}>
            {props.children}
        </div>
    )
}

export default UniversalWrapper