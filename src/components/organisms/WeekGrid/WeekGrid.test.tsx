import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MONDAY_ABSENCES, WEEK, WEEK_DAY_NAMES } from '../../../test/scheduleData'
import { WeekGrid, type WeekGridProps } from './WeekGrid'

const TODAY = '2026-11-30'

function setup(props: Partial<WeekGridProps> = {}) {
  const onSelectEntry = vi.fn()
  const result = render(<WeekGrid days={WEEK} today={TODAY} onSelectEntry={onSelectEntry} {...props} />)
  return { ...result, onSelectEntry, user: userEvent.setup() }
}

describe('WeekGrid', () => {
  // Scenario: Desktop overview -> all seven days side by side.
  it('renders seven day columns, Sunday to Saturday', () => {
    setup()
    const columns = screen.getAllByRole('region')
    expect(columns).toHaveLength(7)
    columns.forEach((column, index) => {
      expect(column).toHaveAccessibleName(WEEK_DAY_NAMES[index]!)
    })
  })

  it('Desktop overview: shows job numbers, names, start times, crew names and absences without extra taps', () => {
    setup()
    const monday = screen.getByRole('region', { name: 'Monday, November 30' })
    expect(within(monday).getByText('#2402')).toBeInTheDocument()
    expect(within(monday).getByText('Henderson Remodel')).toBeInTheDocument()
    expect(within(monday).getByText('8:30 AM')).toBeInTheDocument()
    expect(within(monday).getByText('Austin Brandt')).toBeInTheDocument()
    expect(within(monday).getByText('Eva Lopez')).toBeInTheDocument()
    expect(within(monday).getByText('#2415')).toBeInTheDocument()
    expect(within(monday).getByText('Lakeside Deck')).toBeInTheDocument()
    expect(within(monday).getByText('1:00 PM')).toBeInTheDocument()
    expect(within(monday).getByText('Gina Park')).toBeInTheDocument()
    expect(within(monday).getByRole('list', { name: 'Absent (2)' })).toBeInTheDocument()

    const sunday = screen.getByRole('region', { name: 'Sunday, November 29' })
    expect(within(sunday).getByText('No jobs')).toBeInTheDocument()
  })

  it('labels only today\'s column with "Today"', () => {
    setup()
    expect(screen.getAllByText('Today')).toHaveLength(1)
    expect(within(screen.getByRole('region', { name: 'Monday, November 30' })).getByText('Today')).toBeInTheDocument()
  })

  it('passes emptyMessage to the empty columns', () => {
    setup({ emptyMessage: 'Not scheduled' })
    expect(screen.getAllByText('Not scheduled')).toHaveLength(6)
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
  })

  describe('highlighted day', () => {
    it('highlights only the column of highlightedDate', () => {
      setup({ highlightedDate: '2026-12-02' })
      for (const name of WEEK_DAY_NAMES) {
        const column = screen.getByRole('region', { name })
        if (name === 'Wednesday, December 2') {
          expect(column).toHaveAttribute('data-highlighted', 'true')
        } else {
          expect(column).not.toHaveAttribute('data-highlighted')
        }
      }
    })

    it('highlights no column without highlightedDate', () => {
      setup()
      for (const column of screen.getAllByRole('region')) {
        expect(column).not.toHaveAttribute('data-highlighted')
      }
    })

    it('highlights no column for a date outside the week', () => {
      setup({ highlightedDate: '2026-12-09' })
      for (const column of screen.getAllByRole('region')) {
        expect(column).not.toHaveAttribute('data-highlighted')
      }
    })

    it('moves the highlight when highlightedDate changes', () => {
      const { rerender, onSelectEntry } = setup({ highlightedDate: '2026-11-30' })
      expect(screen.getByRole('region', { name: 'Monday, November 30' })).toHaveAttribute('data-highlighted', 'true')

      rerender(<WeekGrid days={WEEK} today={TODAY} onSelectEntry={onSelectEntry} highlightedDate="2026-12-05" />)
      expect(screen.getByRole('region', { name: 'Monday, November 30' })).not.toHaveAttribute('data-highlighted')
      expect(screen.getByRole('region', { name: 'Saturday, December 5' })).toHaveAttribute('data-highlighted', 'true')
    })
  })

  it('calls onSelectEntry with the entry id when a card is clicked', async () => {
    const { user, onSelectEntry } = setup()
    await user.click(screen.getByRole('button', { name: /#2402/ }))
    expect(onSelectEntry).toHaveBeenCalledTimes(1)
    expect(onSelectEntry).toHaveBeenCalledWith(101)
  })

  it('marks the selected entry card with aria-current', () => {
    setup({ selectedEntryId: 102 })
    expect(screen.getByRole('button', { name: /#2415/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: /#2402/ })).not.toHaveAttribute('aria-current')
  })

  it('passes the chosen employee to the columns', () => {
    setup({ highlightEmployeeId: 7 })
    expect(screen.getByText('Gina Park')).toHaveTextContent(/^Gina Park \(you\)$/)
    expect(screen.getAllByText(/\(you\)/)).toHaveLength(1)
  })

  it('passes highlightIsSelf={false} to the columns: highlighted, no " (you)"', () => {
    setup({ highlightEmployeeId: 7, highlightIsSelf: false })
    expect(screen.getByText('Gina Park')).toHaveTextContent(/^Gina Park$/)
    expect(screen.getByText('Gina Park').closest('.text-me-highlight')).not.toBeNull()
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
  })

  // my-schedule "Employee absent on a day".
  it('passes hideEmptyWithAbsences to the columns: a day with only absences has no empty message', () => {
    const days = WEEK.map((day) => (day.date === '2026-12-03' ? { ...day, absences: MONDAY_ABSENCES.slice(0, 1) } : day))
    setup({ days, emptyMessage: 'Not scheduled', hideEmptyWithAbsences: true })
    const thursday = screen.getByRole('region', { name: 'Thursday, December 3' })
    expect(within(thursday).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(within(thursday).getByText('Hank Lee')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Friday, December 4' })).getByText('Not scheduled')).toBeInTheDocument()
    expect(screen.getAllByText('Not scheduled')).toHaveLength(5)
  })
})
