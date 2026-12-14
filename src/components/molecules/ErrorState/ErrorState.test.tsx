import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorState } from './ErrorState'

describe('ErrorState', () => {
  // Scenario: Backend unreachable -> an error message and a "Retry" button.
  it('is an alert with the default message and a "Retry" button', () => {
    render(<ErrorState onRetry={() => {}} />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load the schedule.")
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled()
  })

  it('shows a custom message', () => {
    render(<ErrorState message="Couldn't load the catalogs." onRetry={() => {}} />)
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load the catalogs.")
    expect(screen.getByRole('alert')).not.toHaveTextContent("Couldn't load the schedule.")
  })

  // Scenario: Retry after failure -> the user presses "Retry".
  it('calls onRetry when "Retry" is pressed', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('while retrying, disables the button, keeps its name "Retry" and shows a hidden spinner', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} retrying />)

    const button = screen.getByRole('button', { name: 'Retry' })
    expect(button).toBeDisabled()
    // The spinner is decorative: not exposed, but present inside the button.
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(button).toContainElement(screen.getByRole('status', { hidden: true }))

    await user.click(button)
    expect(onRetry).not.toHaveBeenCalled()
  })

  it('shows no spinner when not retrying', () => {
    render(<ErrorState onRetry={() => {}} />)
    expect(screen.queryByRole('status', { hidden: true })).not.toBeInTheDocument()
  })
})
