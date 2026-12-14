import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('renders a button named by its content', () => {
    render(<Button>Today</Button>)
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
  })

  it('is type="button" by default so it never submits a form', () => {
    render(<Button>Today</Button>)
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('type', 'button')
  })

  it('lets the caller override the type', () => {
    render(<Button type="submit">Send</Button>)
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit')
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Today</Button>)

    await user.click(screen.getByRole('button', { name: 'Today' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('calls onClick when activated from the keyboard', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Today</Button>)

    await user.tab()
    expect(screen.getByRole('button', { name: 'Today' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')

    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('is disabled and does not call onClick when disabled', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Today
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Today' })

    expect(button).toBeDisabled()
    await user.click(button)

    expect(onClick).not.toHaveBeenCalled()
  })

  it.each([
    ['default', 'bg-surface-2'],
    ['ghost', 'bg-transparent'],
  ] as const)('applies the %s variant background', (variant, expectedClass) => {
    render(<Button variant={variant}>Today</Button>)
    expect(screen.getByRole('button', { name: 'Today' })).toHaveClass(expectedClass)
  })

  it('uses the default variant when none is given', () => {
    render(<Button>Today</Button>)
    const button = screen.getByRole('button', { name: 'Today' })
    expect(button).toHaveClass('bg-surface-2')
    expect(button).not.toHaveClass('bg-transparent')
  })

  it('keeps the caller className and passes native props through', () => {
    render(
      <Button className="extra" aria-pressed="true">
        Today
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Today' })
    expect(button).toHaveClass('extra')
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })
})
