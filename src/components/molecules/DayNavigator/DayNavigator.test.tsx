import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Icon } from '../../atoms/Icon'
import { DayNavigator, type DayNavigatorProps } from './DayNavigator'

/**
 * DayNavigator (change quieter-start-and-day-nav, design.md Decision 3; schedule-browsing delta
 * "Phone day view"): "Week view", previous / next day and the day label, with no "Today". The day
 * label is a button that opens the day picker (change phone-start-day-picker, design.md Decision 6).
 */

const DATE_BUTTON = 'Choose a day, Mon, Dec 21'

function iconMarkup(name: 'calendar' | 'chevron-down'): string {
  const { container, unmount } = render(<Icon name={name} />)
  const markup = container.querySelector('svg')!.innerHTML
  unmount()
  return markup
}

function setup(props: Partial<DayNavigatorProps> = {}) {
  const handlers = { onBack: vi.fn(), onPrevious: vi.fn(), onNext: vi.fn(), onPickDay: vi.fn() }
  const view = render(<DayNavigator dayLabel="Mon, Dec 21" {...handlers} {...props} />)
  return { ...view, ...handlers, user: userEvent.setup() }
}

describe('DayNavigator', () => {
  it('is a navigation landmark named "Day navigation" with "Week view", previous day, the date and next day, in order', () => {
    setup()
    const nav = screen.getByRole('navigation', { name: 'Day navigation' })
    expect(nav.tagName).toBe('NAV')
    const buttons = within(nav).getAllByRole('button')
    expect(buttons).toHaveLength(4)
    expect(buttons[0]).toHaveAccessibleName('Back to week view')
    expect(buttons[1]).toHaveAccessibleName('Previous day')
    expect(buttons[2]).toHaveAccessibleName(DATE_BUTTON)
    expect(buttons[3]).toHaveAccessibleName('Next day')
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
    const calendar = iconMarkup('calendar')
    setup()
    const icon = screen.getByRole('button', { name: 'Back to week view' }).querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon!.innerHTML).toBe(calendar)
  })

  describe('date button (change phone-start-day-picker, design.md Decision 6)', () => {
    it('the day label is a button named "Choose a day, Mon, Dec 21" that shows the label as its text', () => {
      setup()
      const button = within(screen.getByRole('navigation', { name: 'Day navigation' })).getByRole('button', {
        name: DATE_BUTTON,
      })
      expect(button.tagName).toBe('BUTTON')
      expect(button).toHaveTextContent(/^Mon, Dec 21$/)
      // Label in name (WCAG 2.5.3): the visible text is part of the accessible name.
      expect(DATE_BUTTON).toContain(button.textContent!.trim())
    })

    it('tells it opens a dialog (aria-haspopup="dialog")', () => {
      setup()
      expect(screen.getByRole('button', { name: DATE_BUTTON })).toHaveAttribute('aria-haspopup', 'dialog')
    })

    it('shows a decorative down chevron after the text', () => {
      const chevronDown = iconMarkup('chevron-down')
      setup()
      const button = screen.getByRole('button', { name: DATE_BUTTON })
      const icon = button.querySelector('svg')
      expect(icon).not.toBeNull()
      expect(icon).toHaveAttribute('aria-hidden', 'true')
      expect(icon!.innerHTML).toBe(chevronDown)
      // After the text: the label comes first in the button.
      const label = within(button).getByText('Mon, Dec 21')
      expect(label.compareDocumentPosition(icon!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('a click calls only onPickDay', async () => {
      const { user, onBack, onPrevious, onNext, onPickDay } = setup()
      await user.click(screen.getByRole('button', { name: DATE_BUTTON }))
      expect(onPickDay).toHaveBeenCalledTimes(1)
      expect(onBack).not.toHaveBeenCalled()
      expect(onPrevious).not.toHaveBeenCalled()
      expect(onNext).not.toHaveBeenCalled()
    })

    it.each([
      ['Enter', '{Enter}'],
      ['Space', ' '],
    ])('works from the keyboard (%s)', async (_, key) => {
      const { user, onPickDay } = setup()
      screen.getByRole('button', { name: DATE_BUTTON }).focus()
      await user.keyboard(key)
      expect(onPickDay).toHaveBeenCalledTimes(1)
    })

    it('the name follows a new label', () => {
      const { rerender, onBack, onPrevious, onNext, onPickDay } = setup()
      rerender(
        <DayNavigator
          dayLabel="Tue, Dec 22"
          onBack={onBack}
          onPrevious={onPrevious}
          onNext={onNext}
          onPickDay={onPickDay}
        />,
      )
      expect(screen.getByRole('button', { name: 'Choose a day, Tue, Dec 22' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: DATE_BUTTON })).not.toBeInTheDocument()
    })
  })

  it('shows the day label in a polite live region inside the date button', () => {
    setup()
    const label = within(screen.getByRole('navigation', { name: 'Day navigation' })).getByText('Mon, Dec 21')
    expect(label).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByRole('button', { name: DATE_BUTTON })).toContainElement(label)
    // The live region holds only the label, not the button's name prefix or the icon.
    expect(label).toHaveTextContent(/^Mon, Dec 21$/)
    expect(label.querySelector('svg')).toBeNull()
  })

  it('the live region follows a new label', () => {
    const { rerender, onBack, onPrevious, onNext, onPickDay } = setup()
    rerender(
      <DayNavigator dayLabel="Tue, Dec 22" onBack={onBack} onPrevious={onPrevious} onNext={onNext} onPickDay={onPickDay} />,
    )
    expect(screen.getByText('Tue, Dec 22')).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByText('Mon, Dec 21')).not.toBeInTheDocument()
  })

  it('the live region element stays mounted when the label changes, so the change is announced', () => {
    const { rerender, onBack, onPrevious, onNext, onPickDay } = setup()
    const region = screen.getByText('Mon, Dec 21')
    rerender(
      <DayNavigator dayLabel="Tue, Dec 22" onBack={onBack} onPrevious={onPrevious} onNext={onNext} onPickDay={onPickDay} />,
    )
    expect(screen.getByText('Tue, Dec 22')).toBe(region)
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
    [DATE_BUTTON, 'onPickDay'],
    ['Next day', 'onNext'],
  ] as const)('"%s" calls only %s', async (name, handler) => {
    const { user, onBack, onPrevious, onNext, onPickDay } = setup()
    const handlers = { onBack, onPrevious, onNext, onPickDay }
    await user.click(screen.getByRole('button', { name }))
    expect(handlers[handler]).toHaveBeenCalledTimes(1)
    for (const [key, fn] of Object.entries(handlers)) {
      if (key !== handler) expect(fn, key).not.toHaveBeenCalled()
    }
  })

  it('the controls work from the keyboard, in order: Week view, Previous day, the date, Next day', async () => {
    const { user, onBack, onPrevious, onNext, onPickDay } = setup()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Back to week view' })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Previous day' })).toHaveFocus()
    await user.keyboard(' ')
    await user.tab()
    expect(screen.getByRole('button', { name: DATE_BUTTON })).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Next day' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onPrevious).toHaveBeenCalledTimes(1)
    expect(onPickDay).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('passes className to the landmark', () => {
    setup({ className: 'custom-class' })
    expect(screen.getByRole('navigation', { name: 'Day navigation' })).toHaveClass('custom-class')
  })
})
