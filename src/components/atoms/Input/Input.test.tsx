import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Input } from './Input'

function ControlledInput({ onValue }: { onValue: (value: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <Input
      aria-label="Search"
      value={value}
      onChange={(event) => {
        setValue(event.target.value)
        onValue(event.target.value)
      }}
    />
  )
}

describe('Input', () => {
  it('renders a textbox with native props (label, placeholder)', () => {
    render(<Input aria-label="Search" placeholder="Job or employee" />)
    const input = screen.getByRole('textbox', { name: 'Search' })
    expect(input).toHaveAttribute('placeholder', 'Job or employee')
  })

  it('can be named by an associated <label>', () => {
    render(
      <>
        <label htmlFor="q">Query</label>
        <Input id="q" />
      </>,
    )
    expect(screen.getByRole('textbox', { name: 'Query' })).toBeInTheDocument()
  })

  it('calls onChange for every typed character', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Input aria-label="Search" onChange={onChange} />)

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'abc')

    expect(onChange).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveValue('abc')
  })

  it('works as a controlled input', async () => {
    const user = userEvent.setup()
    const onValue = vi.fn()
    render(<ControlledInput onValue={onValue} />)
    const input = screen.getByRole('textbox', { name: 'Search' })

    await user.type(input, 'Austin')
    expect(input).toHaveValue('Austin')
    expect(onValue).toHaveBeenLastCalledWith('Austin')

    await user.clear(input)
    expect(input).toHaveValue('')
    expect(onValue).toHaveBeenLastCalledWith('')
  })

  it('does not accept input or call onChange when disabled', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Input aria-label="Search" disabled onChange={onChange} />)
    const input = screen.getByRole('textbox', { name: 'Search' })

    expect(input).toBeDisabled()
    await user.type(input, 'abc')

    expect(onChange).not.toHaveBeenCalled()
    expect(input).toHaveValue('')
  })

  it('is boxed (own border) by default', () => {
    render(<Input aria-label="Search" />)
    const input = screen.getByRole('textbox', { name: 'Search' })
    expect(input).toHaveClass('border', 'border-border')
    expect(input).not.toHaveClass('bg-transparent')
  })

  it('`bare` is transparent and borderless', () => {
    render(<Input aria-label="Search" bare />)
    const input = screen.getByRole('textbox', { name: 'Search' })
    expect(input).toHaveClass('bg-transparent', 'border-0')
    expect(input).not.toHaveClass('border-border')
  })

  it('does not forward `bare` to the DOM', () => {
    render(<Input aria-label="Search" bare />)
    expect(screen.getByRole('textbox', { name: 'Search' })).not.toHaveAttribute('bare')
  })
})
