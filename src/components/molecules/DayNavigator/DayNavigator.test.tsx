import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Icon } from '../../atoms/Icon'
import { DayNavigator, type DayNavigatorProps } from './DayNavigator'

/**
 * DayNavigator (change quieter-start-and-day-nav, design.md Decision 3; schedule-browsing delta
 * "Phone day view"): "Week view", previous / next day and the day label, with no "Today".
 */

function setup(props: Partial<DayNavigatorProps> = {}) {
  const handlers = { onBack: vi.fn(), onPrevious: vi.fn(), onNext: vi.fn() }
  const view = render(<DayNavigator dayLabel="Mon, Dec 21" {...handlers} {...props} />)
  return { ...view, ...handlers, user: userEvent.setup() }
}

describe('DayNavigator', () => {
  it('is a navigation landmark named "Day navigation" with "Week view" and the previous / next day controls', () => {
    setup()
    const nav = screen.getByRole('navigation', { name: 'Day navigation' })
    expect(nav.tagName).toBe('NAV')
    const buttons = within(nav).getAllByRole('button')
    expect(buttons).toHaveLength(3)
    expect(buttons[0]).toHaveAccessibleName('Back to week view')
    expect(buttons[1]).toHaveAccessibleName('Previous day')
    expect(buttons[2]).toHaveAccessibleName('Next day')
  })

  it('"Week view" is a button with visible text, named "Back to week view" (the name contains the text)', () => {
    setup()
    const back = screen.getByRole('button', { name: 'Back to week view' })
    expect(back.tagName).toBe('BUTTON')
    const visible = back.textContent?.trim() ?? ''
    expect(visible).toBe('Week view')
    expect(back).toHaveAccessibleName('Back to week view')
    // Label in name (WCAG 2.5.3), compared case-insensitively as speech input does.
    expect('Back to week view'.toLowerCase()).toContain(visible.toLowerCase())
  })

  it('"Week view" carries the decorative calendar icon', () => {
    const calendar = (() => {
      const { container, unmount } = render(<Icon name="calendar" />)
      const markup = container.querySelector('svg')!.innerHTML
      unmount()
      return markup
    })()
    setup()
    const icon = screen.getByRole('button', { name: 'Back to week view' }).querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon!.innerHTML).toBe(calendar)
  })

  it('shows the day label in a polite live region', () => {
    setup()
    const label = within(screen.getByRole('navigation', { name: 'Day navigation' })).getByText('Mon, Dec 21')
    expect(label).toHaveAttribute('aria-live', 'polite')
  })

  it('the live region follows a new label', () => {
    const { rerender, onBack, onPrevious, onNext } = setup()
    rerender(<DayNavigator dayLabel="Tue, Dec 22" onBack={onBack} onPrevious={onPrevious} onNext={onNext} />)
    expect(screen.getByText('Tue, Dec 22')).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByText('Mon, Dec 21')).not.toBeInTheDocument()
  })

  it('the label truncates rather than wrapping (the row must fit at 320px)', () => {
    setup({ dayLabel: 'Wednesday, September 30, 2026' })
    // No ARIA equivalent: the truncate class is the behavior.
    expect(screen.getByText('Wednesday, September 30, 2026')).toHaveClass('truncate')
  })

  it('has no "Today" control and no week controls', () => {
    setup()
    expect(screen.queryByRole('button', { name: /today/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /week$/i })).not.toBeInTheDocument()
  })

  it.each([
    ['Back to week view', 'onBack'],
    ['Previous day', 'onPrevious'],
    ['Next day', 'onNext'],
  ] as const)('"%s" calls only %s', async (name, handler) => {
    const { user, onBack, onPrevious, onNext } = setup()
    const handlers = { onBack, onPrevious, onNext }
    await user.click(screen.getByRole('button', { name }))
    expect(handlers[handler]).toHaveBeenCalledTimes(1)
    for (const [key, fn] of Object.entries(handlers)) {
      if (key !== handler) expect(fn, key).not.toHaveBeenCalled()
    }
  })

  it('the controls work from the keyboard, in order: Week view, Previous day, Next day', async () => {
    const { user, onBack, onPrevious, onNext } = setup()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Back to week view' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Previous day' })).toHaveFocus()
    await user.keyboard(' ')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Next day' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onPrevious).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('passes className to the landmark', () => {
    setup({ className: 'custom-class' })
    expect(screen.getByRole('navigation', { name: 'Day navigation' })).toHaveClass('custom-class')
  })
})
