import ButtonLayout from './ButtonLayout'

const SubmitButton = (props) => {
  return (
    <ButtonLayout onClick={props.onClick}>
      Submit
    </ButtonLayout>
  )
}

export default SubmitButton