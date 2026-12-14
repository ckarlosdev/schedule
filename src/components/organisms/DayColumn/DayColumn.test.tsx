import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { JOB_2402, MONDAY, MONDAY_ABSENCES, makeDay } from '../../../test/scheduleData'
import { DayColumn, type DayColumnProps } from './DayColumn'

const TODAY = '2026-11-30'

function setup(props: Partial<DayColumnProps> = {}) {
  const onSelectEntry = vi.fn()
  render(<DayColumn day={MONDAY} today={TODAY} onSelectEntry={onSelectEntry} {...props} />)
  return { onSelectEntry, user: userEvent.setup() }
}

describe('DayColumn', () => {
  it('is a region named by its date', () => {
    setup()
    expect(screen.getByRole('region', { name: 'Monday, November 30' })).toBeInTheDocument()
  })

  it('shows the weekday, the day of the month and the job count in its head', () => {
    setup({ today: '2026-12-02' })
    const column = screen.getByRole('region', { name: 'Monday, November 30' })
    expect(within(column).getByText('MON')).toBeInTheDocument()
    expect(within(column).getByText('30')).toBeInTheDocument()
    expect(within(column).getByText('jobs')).toHaveClass('sr-only')
  })

  it('Today is highlighted: labels today\'s column with "Today"', () => {
    setup()
    expect(within(screen.getByRole('region')).getByText('Today')).toBeInTheDocument()
  })

  it('has no "Today" label on another day', () => {
    setup({ today: '2026-12-02' })
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
  })

  // Desktop overview: jobs with number, name, start time and every crew name, then absences.
  it('lists full job cards with every crew name, followed by the absences', () => {
    setup()
    const column = screen.getByRole('region', { name: 'Monday, November 30' })
    const jobList = within(column).getByRole('list', { name: 'Jobs' })
    const jobs = within(jobList).getAllByRole('button')
    expect(jobs).toHaveLength(2)
    // jsdom has no CSS, so the block-level parts are not space-separated in its name computation.
    expect(jobs[0]).toHaveAccessibleName(/^#2402\s*8:30 AM\s*Henderson Remodel$/)
    expect(within(jobs[0]!).getByText('#2402')).toBeInTheDocument()
    expect(within(jobs[0]!).getByText('Henderson Remodel')).toBeInTheDocument()
    expect(within(jobs[0]!).getByText('8:30 AM')).toBeInTheDocument()
    // The full card lists the crew after its button, inside the same job item.
    const firstJob = jobs[0]!.closest('li')!
    for (const member of JOB_2402.crew) {
      expect(within(firstJob).getByText(member.name)).toBeInTheDocument()
    }
    expect(within(firstJob).queryByText('+2')).not.toBeInTheDocument()

    const absences = within(column).getByRole('list', { name: 'Absent (2)' })
    expect(within(absences).getByText('Hank Lee')).toBeInTheDocument()
    expect(within(absences).getByText('Vacation')).toBeInTheDocument()
    expect(within(absences).getByText('Back on Thursday')).toBeInTheDocument()
    expect(jobs[1]!.compareDocumentPosition(absences) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows "No jobs" for an empty day, and no absence list', () => {
    setup({ day: makeDay('2026-11-29') })
    const column = screen.getByRole('region', { name: 'Sunday, November 29' })
    expect(within(column).getByText('No jobs')).toBeInTheDocument()
    expect(within(column).queryByRole('list')).not.toBeInTheDocument()
  })

  it('Unscheduled day: shows "Not scheduled" through emptyMessage', () => {
    setup({ day: makeDay('2026-12-04'), emptyMessage: 'Not scheduled' })
    expect(screen.getByText('Not scheduled')).toBeInTheDocument()
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
  })

  // my-schedule "Employee absent on a day": the absence speaks for the day.
  it('Employee absent on a day: with hideEmptyWithAbsences, a day with only absences shows them and no empty message', () => {
    setup({
      day: makeDay('2026-12-03', [], MONDAY_ABSENCES.slice(0, 1)),
      emptyMessage: 'Not scheduled',
      hideEmptyWithAbsences: true,
    })
    const column = screen.getByRole('region', { name: 'Thursday, December 3' })
    expect(within(column).queryByText('Not scheduled')).not.toBeInTheDocument()
    const absences = within(column).getByRole('list', { name: 'Absent (1)' })
    expect(within(absences).getByText('Hank Lee')).toBeInTheDocument()
    expect(within(absences).getByText('Back on Thursday')).toBeInTheDocument()
  })

  it('with hideEmptyWithAbsences, a day with neither jobs nor absences still shows the empty message', () => {
    setup({ day: makeDay('2026-12-04'), emptyMessage: 'Not scheduled', hideEmptyWithAbsences: true })
    expect(screen.getByText('Not scheduled')).toBeInTheDocument()
  })

  it('without hideEmptyWithAbsences (default), a day with only absences shows the empty message and the absences', () => {
    setup({ day: makeDay('2026-12-03', [], MONDAY_ABSENCES.slice(0, 1)) })
    expect(screen.getByText('No jobs')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Absent (1)' })).toBeInTheDocument()
  })

  it('marks the column highlighted with data-highlighted="true"', () => {
    setup({ highlighted: true })
    expect(screen.getByRole('region')).toHaveAttribute('data-highlighted', 'true')
  })

  it('has no data-highlighted when not highlighted', () => {
    setup()
    expect(screen.getByRole('region')).not.toHaveAttribute('data-highlighted')
  })

  it('calls onSelectEntry with the entry id when a card is clicked', async () => {
    const { user, onSelectEntry } = setup()
    await user.click(screen.getByRole('button', { name: /#2415/ }))
    expect(onSelectEntry).toHaveBeenCalledTimes(1)
    expect(onSelectEntry).toHaveBeenCalledWith(102)
  })

  it('marks only the selected entry card with aria-current', () => {
    setup({ selectedEntryId: 101 })
    expect(screen.getByRole('button', { name: /#2402/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: /#2415/ })).not.toHaveAttribute('aria-current')
  })

  // my-schedule: Highlight the chosen employee in crews and absences.
  it('highlights the chosen employee in the full crew list and in the absences', () => {
    setup({ highlightEmployeeId: 4 })
    expect(screen.getByText('Dan Kim')).toHaveTextContent(/^Dan Kim \(you\)$/)

    const absences = screen.getAllByRole('list', { name: 'Absent (2)' })
    expect(absences).toHaveLength(1)
    expect(within(absences[0]!).queryByText(/\(you\)/)).not.toBeInTheDocument()
  })

  it('highlights an absent chosen employee', () => {
    setup({ highlightEmployeeId: 8 })
    expect(screen.getByText('Hank Lee')).toHaveTextContent(/^Hank Lee \(you\)$/)
  })

  // Employee filter for someone else: highlighted, but not "you".
  it('forwards highlightIsSelf={false} to the crews and the absences: no " (you)"', () => {
    const { unmount } = render(
      <DayColumn day={MONDAY} today={TODAY} highlightEmployeeId={4} highlightIsSelf={false} onSelectEntry={vi.fn()} />,
    )
    expect(screen.getByText('Dan Kim')).toHaveTextContent(/^Dan Kim$/)
    expect(screen.getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    unmount()

    setup({ highlightEmployeeId: 8, highlightIsSelf: false })
    expect(screen.getByText('Hank Lee')).toHaveTextContent(/^Hank Lee$/)
    expect(screen.getByText('Hank Lee')).toHaveClass('text-me-highlight')
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
  })
})
