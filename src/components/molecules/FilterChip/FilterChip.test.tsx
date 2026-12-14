import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FilterChip } from './FilterChip'

describe('FilterChip', () => {
  it('shows the filter label and a clear button named "Clear filter" by default', () => {
    render(<FilterChip label="Job 2402" onClear={() => {}} />)
    expect(screen.getByText('Job 2402')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument()
  })

  it('names the clear button with clearLabel', () => {
    render(<FilterChip label="Ana Ruiz" clearLabel="Clear employee filter" onClear={() => {}} />)
    expect(screen.getByRole('button', { name: 'Clear employee filter' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument()
  })

  it('calls onClear when the clear button is pressed', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    render(<FilterChip label="Job 2402" onClear={onClear} />)

    await user.click(screen.getByRole('button', { name: 'Clear filter' }))

    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('calls onClear from the keyboard', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    render(<FilterChip label="Job 2402" onClear={onClear} />)

    await user.tab()
    expect(screen.getByRole('button', { name: 'Clear filter' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(onClear).toHaveBeenCalledTimes(1)
  })
})
