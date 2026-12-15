import { createRef } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'
import {
  JOB_2402,
  JOB_2415,
  MONDAY,
  MONDAY_ABSENCES,
  makeDay,
  makeEntry,
  makeUnpublishedDay,
} from '../../../test/scheduleData'
import { DayRow } from './DayRow'

const TODAY = '2026-11-30'

describe('DayRow', () => {
  describe('Day with jobs and absences', () => {
    it('shows chips "2402" and "2415" in day order and an indicator of 2 absences', () => {
      render(<DayRow day={MONDAY} today="2026-12-02" onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: 'Monday, November 30: 2 jobs, 2 absent' })
      const first = within(row).getByText('2402')
      const second = within(row).getByText('2415')
      expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(row).getByText('2 off')).toBeInTheDocument()
      expect(within(row).queryByText('No jobs')).not.toBeInTheDocument()
    })

    it('shows the weekday and the day of the month', () => {
      render(<DayRow day={MONDAY} today="2026-12-02" onSelect={vi.fn()} />)
      const row = screen.getByRole('button')
      expect(within(row).getByText('MON')).toBeInTheDocument()
      expect(within(row).getByText('30')).toBeInTheDocument()
    })
  })

  describe('Day without jobs', () => {
    it('shows "No jobs" and has no absence indicator', () => {
      render(<DayRow day={makeDay('2026-11-29')} today={TODAY} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: 'Sunday, November 29: No jobs' })
      expect(within(row).getByText('No jobs')).toBeInTheDocument()
      expect(within(row).queryByText(/off$/)).not.toBeInTheDocument()
    })

    // my-schedule: Unscheduled day.
    it('Unscheduled day: shows "Not scheduled" through emptyMessage', () => {
      render(
        <DayRow day={makeDay('2026-12-04')} today={TODAY} emptyMessage="Not scheduled" onSelect={vi.fn()} />,
      )
      const row = screen.getByRole('button', { name: 'Friday, December 4: Not scheduled' })
      expect(within(row).getByText('Not scheduled')).toBeInTheDocument()
      expect(within(row).queryByText('No jobs')).not.toBeInTheDocument()
    })

    // my-schedule "Employee absent on a day": the "N off" badge speaks for the day.
    it('with hideEmptyWithAbsences, a day with only absences omits the empty message (text and name)', () => {
      render(
        <DayRow
          day={makeDay('2026-12-10', [], MONDAY_ABSENCES.slice(0, 1))}
          today={TODAY}
          emptyMessage="Not scheduled"
          hideEmptyWithAbsences
          onSelect={vi.fn()}
        />,
      )
      const row = screen.getByRole('button', { name: 'Thursday, December 10: 1 absent' })
      expect(within(row).queryByText('Not scheduled')).not.toBeInTheDocument()
      expect(within(row).getByText('1 off')).toBeInTheDocument()
    })

    it('with hideEmptyWithAbsences, a day with neither jobs nor absences keeps the empty message', () => {
      render(
        <DayRow
          day={makeDay('2026-12-04')}
          today={TODAY}
          emptyMessage="Not scheduled"
          hideEmptyWithAbsences
          onSelect={vi.fn()}
        />,
      )
      const row = screen.getByRole('button', { name: 'Friday, December 4: Not scheduled' })
      expect(within(row).getByText('Not scheduled')).toBeInTheDocument()
    })

    it('with hideEmptyWithAbsences, a day with jobs is unchanged', () => {
      render(<DayRow day={MONDAY} today="2026-12-02" hideEmptyWithAbsences onSelect={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'Monday, November 30: 2 jobs, 2 absent' })).toBeInTheDocument()
    })

    it('still counts the absences of a day without jobs', () => {
      render(
        <DayRow day={makeDay('2026-11-29', [], MONDAY_ABSENCES.slice(0, 1))} today={TODAY} onSelect={vi.fn()} />,
      )
      const row = screen.getByRole('button', { name: 'Sunday, November 29: No jobs, 1 absent' })
      expect(within(row).getByText('1 off')).toBeInTheDocument()
    })
  })

  describe('accessible name', () => {
    it.each([
      ['today, with jobs and absences', MONDAY, TODAY, 'Monday, November 30, Today: 2 jobs, 2 absent'],
      ['singular job, no absences', makeDay('2026-12-01', [JOB_2402]), TODAY, 'Tuesday, December 1: 1 job'],
      [
        'singular job and absence',
        makeDay('2026-12-01', [JOB_2402], MONDAY_ABSENCES.slice(1)),
        TODAY,
        'Tuesday, December 1: 1 job, 1 absent',
      ],
      ['today without jobs', makeDay('2026-11-30'), TODAY, 'Monday, November 30, Today: No jobs'],
    ])('%s', (_, day, today, name) => {
      render(<DayRow day={day} today={today} onSelect={vi.fn()} />)
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    })
  })

  // Scenario: Today is highlighted -> labeled "Today".
  it('labels today with a "Today" badge, and no other day', () => {
    const { rerender } = render(<DayRow day={MONDAY} today={TODAY} onSelect={vi.fn()} />)
    expect(within(screen.getByRole('button')).getByText('Today')).toBeInTheDocument()

    rerender(<DayRow day={MONDAY} today="2026-12-01" onSelect={vi.fn()} />)
    expect(within(screen.getByRole('button')).queryByText('Today')).not.toBeInTheDocument()
  })

  it('calls onSelect with the date when activated', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<DayRow day={MONDAY} today={TODAY} onSelect={onSelect} />)
    await user.click(screen.getByRole('button'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith('2026-11-30')

    await user.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  // my-schedule: Highlight the chosen employee. The chip has no ARIA state, so the class is the behavior.
  describe('chosen employee', () => {
    it("highlights the chip of a job whose crew includes the employee, and only that chip", () => {
      // Employee 7 (Gina Park) is on 2415 only.
      render(<DayRow day={MONDAY} today={TODAY} highlightEmployeeId={7} onSelect={vi.fn()} />)
      expect(screen.getByText('2415')).toHaveClass('text-me-highlight')
      expect(screen.getByText('2402')).not.toHaveClass('text-me-highlight')
    })

    it('highlights every chip the employee is on', () => {
      const both = makeDay('2026-11-30', [JOB_2402, { ...JOB_2415, crew: [...JOB_2415.crew, JOB_2402.crew[0]!] }])
      render(<DayRow day={both} today={TODAY} highlightEmployeeId={JOB_2402.crew[0]!.id} onSelect={vi.fn()} />)
      expect(screen.getByText('2402')).toHaveClass('text-me-highlight')
      expect(screen.getByText('2415')).toHaveClass('text-me-highlight')
    })

    // The highlighted chips' meaning for screen readers, only when it tells the jobs apart.
    it('describes a partial highlight to screen readers: "Your job: 2415"', () => {
      render(<DayRow day={MONDAY} today={TODAY} highlightEmployeeId={7} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: 'Monday, November 30, Today: 2 jobs, 2 absent' })
      expect(row).toHaveAccessibleDescription('Your job: 2415')
      const describedBy = row.getAttribute('aria-describedby')
      expect(describedBy).toBeTruthy()
      const description = document.getElementById(describedBy!)
      expect(description).toHaveClass('sr-only')
      expect(row).toContainElement(description)
    })

    it('uses the plural "Your jobs: ..." when several, but not all, jobs are highlighted', () => {
      const extra = makeEntry({ id: 103, number: '2420', crew: [JOB_2402.crew[0]!] })
      const day = makeDay('2026-11-30', [JOB_2402, JOB_2415, extra])
      render(<DayRow day={day} today={TODAY} highlightEmployeeId={JOB_2402.crew[0]!.id} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: 'Monday, November 30, Today: 3 jobs' })
      expect(row).toHaveAccessibleDescription('Your jobs: 2402, 2420')
    })

    it.each([
      ['every job is highlighted', makeDay('2026-11-30', [JOB_2402, { ...JOB_2415, crew: [...JOB_2415.crew, JOB_2402.crew[0]!] }]), JOB_2402.crew[0]!.id],
      ['the only job is highlighted', makeDay('2026-11-30', [JOB_2402]), JOB_2402.crew[0]!.id],
      ['the employee is on no job', MONDAY, 42],
      ['no employee is chosen', MONDAY, null],
      ['the day has no jobs', makeDay('2026-11-30'), 7],
    ])('has no description when %s', (_, day, employeeId) => {
      render(<DayRow day={day} today={TODAY} highlightEmployeeId={employeeId} onSelect={vi.fn()} />)
      const row = screen.getByRole('button')
      expect(row).not.toHaveAttribute('aria-describedby')
      expect(row).toHaveAccessibleDescription('')
      expect(screen.queryByText(/^Your jobs?:/)).not.toBeInTheDocument()
    })

    it('keeps the accessible name unchanged with a partial highlight', () => {
      const { rerender } = render(<DayRow day={MONDAY} today={TODAY} onSelect={vi.fn()} />)
      const name = 'Monday, November 30, Today: 2 jobs, 2 absent'
      expect(screen.getByRole('button')).toHaveAccessibleName(name)
      rerender(<DayRow day={MONDAY} today={TODAY} highlightEmployeeId={7} onSelect={vi.fn()} />)
      expect(screen.getByRole('button')).toHaveAccessibleName(name)
    })

    it.each([
      ['on no job', 42],
      ['null', null],
    ])('highlights no chip when the employee is %s', (_, employeeId) => {
      render(<DayRow day={MONDAY} today={TODAY} highlightEmployeeId={employeeId} onSelect={vi.fn()} />)
      expect(screen.getByText('2402')).not.toHaveClass('text-me-highlight')
      expect(screen.getByText('2415')).not.toHaveClass('text-me-highlight')
    })
  })

  // schedule-publication: Unpublished day notice (design.md Decision 3).
  describe('unpublished day', () => {
    const THURSDAY = '2026-12-03'
    const UNPUBLISHED = makeUnpublishedDay(THURSDAY)
    /** Defensive: a day marked unpublished that still carries records (buildWeek never builds one). */
    const UNPUBLISHED_WITH_RECORDS: Day = { ...MONDAY, date: THURSDAY, isPublished: false }

    it('Phone week overview: shows "Schedule not published yet" instead of job chips, an absence count or "No jobs"', () => {
      render(<DayRow day={UNPUBLISHED} today={TODAY} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: `Thursday, December 3: ${UNPUBLISHED_DAY_MESSAGE}` })
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(row).queryByText('No jobs')).not.toBeInTheDocument()
      expect(within(row).queryByText(/off$/)).not.toBeInTheDocument()
      // The date and the chevron stay.
      expect(within(row).getByText('THU')).toBeInTheDocument()
      expect(within(row).getByText('3')).toBeInTheDocument()
    })

    it('renders no chips, "N off" badge or job count even when the day still carries records', () => {
      render(<DayRow day={UNPUBLISHED_WITH_RECORDS} today={TODAY} highlightEmployeeId={7} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: `Thursday, December 3: ${UNPUBLISHED_DAY_MESSAGE}` })
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(row).queryByText('2402')).not.toBeInTheDocument()
      expect(within(row).queryByText('2415')).not.toBeInTheDocument()
      expect(within(row).queryByText('2 off')).not.toBeInTheDocument()
      expect(row).not.toHaveAccessibleName(/jobs?|absent/)
    })

    it('ignores emptyMessage and hideEmptyWithAbsences: the notice replaces "Not scheduled"', () => {
      render(
        <DayRow day={UNPUBLISHED} today={TODAY} emptyMessage="Not scheduled" hideEmptyWithAbsences onSelect={vi.fn()} />,
      )
      const row = screen.getByRole('button', { name: `Thursday, December 3: ${UNPUBLISHED_DAY_MESSAGE}` })
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(row).queryByText('Not scheduled')).not.toBeInTheDocument()
    })

    it('ignores hideEmptyWithAbsences on a day that still carries absences', () => {
      render(
        <DayRow
          day={{ ...makeDay(THURSDAY, [], MONDAY_ABSENCES), isPublished: false }}
          today={TODAY}
          emptyMessage="Not scheduled"
          hideEmptyWithAbsences
          onSelect={vi.fn()}
        />,
      )
      const row = screen.getByRole('button', { name: `Thursday, December 3: ${UNPUBLISHED_DAY_MESSAGE}` })
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(row).queryByText('2 off')).not.toBeInTheDocument()
    })

    it('Today not published: labeled "Today" and named "<date>, Today: Schedule not published yet"', () => {
      render(<DayRow day={UNPUBLISHED} today={THURSDAY} onSelect={vi.fn()} />)
      const row = screen.getByRole('button', { name: `Thursday, December 3, Today: ${UNPUBLISHED_DAY_MESSAGE}` })
      expect(within(row).getByText('Today')).toBeInTheDocument()
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    })

    // The Today highlight is styling with no ARIA equivalent beyond the "Today" label, so the classes are the behavior.
    it('Today not published: keeps the same Today highlight as a published today', () => {
      const { unmount } = render(<DayRow day={makeDay(THURSDAY)} today={THURSDAY} onSelect={vi.fn()} />)
      const published = screen.getByRole('button').className
      const otherDay = render(<DayRow day={makeDay(THURSDAY)} today={TODAY} onSelect={vi.fn()} />)
      const notToday = within(otherDay.container).getByRole('button').className
      otherDay.unmount()
      unmount()
      expect(published).not.toBe(notToday)

      render(<DayRow day={UNPUBLISHED} today={THURSDAY} onSelect={vi.fn()} />)
      expect(screen.getByRole('button').className).toBe(published)
    })

    it('stays a button that calls onSelect with its date', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<DayRow day={UNPUBLISHED} today={TODAY} onSelect={onSelect} />)
      await user.click(screen.getByRole('button', { name: `Thursday, December 3: ${UNPUBLISHED_DAY_MESSAGE}` }))
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledWith(THURSDAY)
    })

    it('has no highlight description, even with a chosen employee on the carried records', () => {
      render(<DayRow day={UNPUBLISHED_WITH_RECORDS} today={TODAY} highlightEmployeeId={7} onSelect={vi.fn()} />)
      const row = screen.getByRole('button')
      expect(row).not.toHaveAttribute('aria-describedby')
      expect(row).toHaveAccessibleDescription('')
      expect(screen.queryByText(/^Your jobs?:/)).not.toBeInTheDocument()
    })
  })

  it('passes `ref` to the row button', () => {
    const ref = createRef<HTMLButtonElement>()
    render(<DayRow day={MONDAY} today={TODAY} onSelect={vi.fn()} ref={ref} />)
    expect(ref.current).toBe(screen.getByRole('button'))
  })
})
