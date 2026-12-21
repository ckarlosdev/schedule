import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DayTile, type DayTileProps } from './DayTile'

/** Day picker tiles (change phone-start-day-picker, requirement "Day picker dates", design.md Decision 1). */

const TODAY: Omit<DayTileProps, 'onSelect'> = {
  label: 'Today',
  month: 'Dec',
  day: '21',
  accessibleName: 'Today, Monday, December 21',
  isToday: true,
}

const WEEKDAY: Omit<DayTileProps, 'onSelect'> = {
  label: 'Wednesday',
  month: 'Dec',
  day: '23',
  accessibleName: 'Wednesday, Wednesday, December 23',
}

function renderTile(props: Partial<DayTileProps> = {}) {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  const view = render(<DayTile {...WEEKDAY} onSelect={onSelect} {...props} />)
  return { user, onSelect, ...view }
}

/** The rounded box that holds the month and the day number (the parent of the day number). */
function boxOf(tile: HTMLElement, day: string) {
  const box = within(tile).getByText(day).parentElement
  expect(box).not.toBeNull()
  return box as HTMLElement
}

describe('DayTile', () => {
  it('is a button that shows the label, the short month and the day of the month', () => {
    renderTile({ label: 'Yesterday', month: 'Dec', day: '20', accessibleName: 'Yesterday, Sunday, December 20' })

    const tile = screen.getByRole('button', { name: 'Yesterday, Sunday, December 20' })
    expect(within(tile).getByText('Yesterday')).toBeInTheDocument()
    expect(within(tile).getByText('Dec')).toBeInTheDocument()
    expect(within(tile).getByText('20')).toBeInTheDocument()
    expect(tile).toHaveAttribute('type', 'button')
  })

  it('shows the label above the box with the month and the day', () => {
    renderTile()
    const tile = screen.getByRole('button')
    const label = within(tile).getByText('Wednesday')
    const box = boxOf(tile, '23')

    expect(box).toContainElement(within(tile).getByText('Dec'))
    expect(box).not.toContainElement(label)
    // The label comes first in document order (above the box).
    expect(label.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('takes its accessible name from `accessibleName`, not from its visible text', () => {
    renderTile(TODAY)

    expect(screen.getByRole('button')).toHaveAccessibleName('Today, Monday, December 21')
    expect(screen.queryByRole('button', { name: /Dec\s*21/ })).not.toBeInTheDocument()
  })

  it('Three days in the center (today highlighted): `isToday` marks the tile as the current date', () => {
    renderTile(TODAY)
    expect(screen.getByRole('button', { name: 'Today, Monday, December 21' })).toHaveAttribute(
      'aria-current',
      'date',
    )
  })

  // The teal "today" tokens are the highlight itself (design.md Decision 1), so the classes are the behavior.
  it('uses the teal "today" tokens with `isToday`: box border and fill, label and day number', () => {
    renderTile(TODAY)
    const tile = screen.getByRole('button')

    expect(boxOf(tile, '21')).toHaveClass('border-today', 'bg-today-soft')
    expect(boxOf(tile, '21')).not.toHaveClass('bg-surface-2')
    expect(within(tile).getByText('Today')).toHaveClass('text-today!')
    expect(within(tile).getByText('21')).toHaveClass('text-today')
  })

  it('without `isToday`, has no highlight: surface-2 with a border, and no aria-current', () => {
    renderTile()
    const tile = screen.getByRole('button')
    const box = boxOf(tile, '23')

    expect(tile).not.toHaveAttribute('aria-current')
    expect(box).toHaveClass('border', 'border-border', 'bg-surface-2')
    expect(box).not.toHaveClass('border-today')
    expect(box).not.toHaveClass('bg-today-soft')
    expect(within(tile).getByText('Wednesday')).not.toHaveClass('text-today!')
    expect(within(tile).getByText('23')).not.toHaveClass('text-today')
  })

  it('`isToday={false}` is the same as leaving it out', () => {
    renderTile({ isToday: false })
    const tile = screen.getByRole('button')
    expect(tile).not.toHaveAttribute('aria-current')
    expect(boxOf(tile, '23')).not.toHaveClass('border-today')
  })

  it('calls `onSelect` once on click', async () => {
    const { user, onSelect } = renderTile()

    await user.click(screen.getByRole('button', { name: 'Wednesday, Wednesday, December 23' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('calls `onSelect` from the keyboard (%s)', async (_key, keys) => {
    const { user, onSelect } = renderTile()
    screen.getByRole('button').focus()

    await user.keyboard(keys)

    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('forwards `ref` to the button', () => {
    const ref = createRef<HTMLButtonElement>()
    renderTile({ ref })

    expect(ref.current).toBe(screen.getByRole('button'))
  })

  it('keeps the caller className on the button', () => {
    renderTile({ className: 'extra' })
    expect(screen.getByRole('button')).toHaveClass('extra')
  })
})
