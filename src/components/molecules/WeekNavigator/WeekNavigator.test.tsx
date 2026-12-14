import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WeekNavigator } from './WeekNavigator'

function setup() {
  const onPrevious = vi.fn()
  const onNext = vi.fn()
  const onToday = vi.fn()
  render(
    <WeekNavigator
      rangeLabel="Dec 6 – 12, 2026"
      onPrevious={onPrevious}
      onNext={onNext}
      onToday={onToday}
    />,
  )
  return { onPrevious, onNext, onToday, user: userEvent.setup() }
}

describe('WeekNavigator', () => {
  it('is a navigation landmark named "Week navigation" with the three controls', () => {
    setup()
    const nav = screen.getByRole('navigation', { name: 'Week navigation' })
    expect(within(nav).getByRole('button', { name: 'Previous week' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: 'Next week' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: 'Today' })).toBeInTheDocument()
  })

  it('shows the range label in a polite live region', () => {
    setup()
    const label = within(screen.getByRole('navigation')).getByText('Dec 6 – 12, 2026')
    expect(label).toHaveAttribute('aria-live', 'polite')
  })

  it('"Previous week" calls only onPrevious', async () => {
    const { user, onPrevious, onNext, onToday } = setup()
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(onPrevious).toHaveBeenCalledTimes(1)
    expect(onNext).not.toHaveBeenCalled()
    expect(onToday).not.toHaveBeenCalled()
  })

  it('"Next week" calls only onNext', async () => {
    const { user, onPrevious, onNext, onToday } = setup()
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onPrevious).not.toHaveBeenCalled()
    expect(onToday).not.toHaveBeenCalled()
  })

  it('"Today" calls only onToday', async () => {
    const { user, onPrevious, onNext, onToday } = setup()
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(onToday).toHaveBeenCalledTimes(1)
    expect(onPrevious).not.toHaveBeenCalled()
    expect(onNext).not.toHaveBeenCalled()
  })

  it('the buttons work from the keyboard', async () => {
    const { user, onPrevious, onNext, onToday } = setup()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Previous week' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveFocus()
    await user.keyboard(' ')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Today' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onPrevious).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onToday).toHaveBeenCalledTimes(1)
  })
})
