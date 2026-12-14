import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MONDAY_ABSENCES, WEEK, WEEK_DAY_NAMES } from '../../../test/scheduleData'
import { swipe } from '../../../test/swipe'
import { WeekList, type WeekListProps } from './WeekList'

const TODAY = '2026-11-30'

function setup(props: Partial<WeekListProps> = {}) {
  const handlers = { onSelectDay: vi.fn(), onPrevious: vi.fn(), onNext: vi.fn() }
  render(<WeekList days={WEEK} today={TODAY} {...handlers} {...props} />)
  return { ...handlers, list: screen.getByRole('list', { name: 'Days of the week' }), user: userEvent.setup() }
}

/** Accessible names of the row buttons, in DOM order. */
function rowNames(list: HTMLElement): string[] {
  return within(list)
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? '')
}

describe('WeekList', () => {
  it('lists the seven days, Sunday to Saturday, one row each', () => {
    const { list } = setup()
    expect(within(list).getAllByRole('listitem')).toHaveLength(7)
    const names = rowNames(list)
    expect(names).toHaveLength(7)
    names.forEach((name, index) => {
      expect(name.startsWith(WEEK_DAY_NAMES[index]!)).toBe(true)
    })
  })

  // Phone week overview scenarios, in the list.
  it('Day with jobs and absences: the Monday row shows chips "2402" and "2415" and 2 absences', () => {
    const { list } = setup()
    const monday = within(list).getByRole('button', { name: 'Monday, November 30, Today: 2 jobs, 2 absent' })
    expect(within(monday).getByText('2402')).toBeInTheDocument()
    expect(within(monday).getByText('2415')).toBeInTheDocument()
    expect(within(monday).getByText('2 off')).toBeInTheDocument()
  })

  it('Day without jobs: the Sunday row shows "No jobs"', () => {
    const { list } = setup()
    const sunday = within(list).getByRole('button', { name: 'Sunday, November 29: No jobs' })
    expect(within(sunday).getByText('No jobs')).toBeInTheDocument()
    expect(within(list).getAllByText('No jobs')).toHaveLength(6)
  })

  it('Unscheduled day: passes "Not scheduled" to the rows without jobs', () => {
    const { list } = setup({ emptyMessage: 'Not scheduled' })
    expect(within(list).getByRole('button', { name: 'Friday, December 4: Not scheduled' })).toBeInTheDocument()
    expect(within(list).getAllByText('Not scheduled')).toHaveLength(6)
    expect(within(list).queryByText('No jobs')).not.toBeInTheDocument()
  })

  // my-schedule "Employee absent on a day".
  it('passes hideEmptyWithAbsences to the rows: a day with only absences has no empty message', () => {
    const days = WEEK.map((day) => (day.date === '2026-12-03' ? { ...day, absences: MONDAY_ABSENCES.slice(0, 1) } : day))
    const { list } = setup({ days, emptyMessage: 'Not scheduled', hideEmptyWithAbsences: true })
    const thursday = within(list).getByRole('button', { name: 'Thursday, December 3: 1 absent' })
    expect(within(thursday).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Friday, December 4: Not scheduled' })).toBeInTheDocument()
    expect(within(list).getAllByText('Not scheduled')).toHaveLength(5)
  })

  it('labels only today with "Today"', () => {
    const { list } = setup()
    expect(within(list).getAllByText('Today')).toHaveLength(1)
    expect(within(within(list).getByRole('button', { name: /^Monday/ })).getByText('Today')).toBeInTheDocument()
  })

  it('passes the chosen employee to the rows (chip highlight)', () => {
    const { list } = setup({ highlightEmployeeId: 7 })
    expect(within(list).getByText('2415')).toHaveClass('text-me-highlight')
    expect(within(list).getByText('2402')).not.toHaveClass('text-me-highlight')
  })

  // Scenario: Opening a day -> the user taps Monday in the week overview.
  it('calls onSelectDay with the date of the tapped day', async () => {
    const { list, user, onSelectDay, onPrevious, onNext } = setup()
    await user.click(within(list).getByRole('button', { name: /^Monday, November 30/ }))
    expect(onSelectDay).toHaveBeenCalledTimes(1)
    expect(onSelectDay).toHaveBeenCalledWith('2026-11-30')

    await user.click(within(list).getByRole('button', { name: /^Saturday, December 5/ }))
    expect(onSelectDay).toHaveBeenLastCalledWith('2026-12-05')
    expect(onPrevious).not.toHaveBeenCalled()
    expect(onNext).not.toHaveBeenCalled()
  })

  describe('Swipe navigation', () => {
    it('Swiping to the next week: a swipe left calls onNext', () => {
      const { list, onNext, onPrevious, onSelectDay } = setup()
      swipe(list, -200)
      expect(onNext).toHaveBeenCalledTimes(1)
      expect(onPrevious).not.toHaveBeenCalled()
      expect(onSelectDay).not.toHaveBeenCalled()
    })

    it('a swipe right calls onPrevious', () => {
      const { list, onNext, onPrevious } = setup()
      swipe(list, 200)
      expect(onPrevious).toHaveBeenCalledTimes(1)
      expect(onNext).not.toHaveBeenCalled()
    })

    it('a swipe that starts on a row still changes the week', () => {
      const { list, onNext } = setup()
      swipe(within(list).getByRole('button', { name: /^Monday/ }), -200)
      expect(onNext).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['a short move left (30px)', -30, 0],
      ['a short move right (30px)', 30, 0],
      ['a vertical scroll', 0, -200],
    ])('%s does nothing', (_, dx, dy) => {
      const { list, onNext, onPrevious } = setup()
      swipe(list, dx, dy)
      expect(onNext).not.toHaveBeenCalled()
      expect(onPrevious).not.toHaveBeenCalled()
    })
  })

  it('calls dayRowRef with each date and its row button', () => {
    const dayRowRef = vi.fn()
    const { list } = setup({ dayRowRef })
    const rows = within(list).getAllByRole('button')
    expect(dayRowRef).toHaveBeenCalledTimes(7)
    WEEK.forEach((day, index) => {
      expect(dayRowRef).toHaveBeenCalledWith(day.date, rows[index])
    })
  })

  it('calls dayRowRef with null for each date when the list unmounts', () => {
    const dayRowRef = vi.fn()
    const handlers = { onSelectDay: vi.fn(), onPrevious: vi.fn(), onNext: vi.fn() }
    const { unmount } = render(<WeekList days={WEEK} today={TODAY} dayRowRef={dayRowRef} {...handlers} />)
    dayRowRef.mockClear()
    unmount()
    for (const day of WEEK) {
      expect(dayRowRef).toHaveBeenCalledWith(day.date, null)
    }
  })
})
