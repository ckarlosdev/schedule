import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'
import { JOB_2402, MONDAY, MONDAY_ABSENCES, makeDay, makeUnpublishedDay } from '../../../test/scheduleData'
import { Icon } from '../../atoms/Icon'
import { DayColumn, type DayColumnProps } from './DayColumn'

const TODAY = '2026-11-30'

function setup(props: Partial<DayColumnProps> = {}) {
  const onSelectEntry = vi.fn()
  render(<DayColumn day={MONDAY} today={TODAY} onSelectEntry={onSelectEntry} {...props} />)
  return { onSelectEntry, user: userEvent.setup() }
}

/** Whether `second` comes after `first` in the document. */
function follows(first: Node, second: Node): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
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

  // Desktop overview: absences, then jobs with number, name, start time, crew count and every crew name.
  it('Desktop overview: lists the absences, then full job cards with the crew count and every crew name', () => {
    setup()
    const column = screen.getByRole('region', { name: 'Monday, November 30' })
    const jobList = within(column).getByRole('list', { name: 'Jobs' })
    // The card buttons, named from the job number; a card with a comment also has "Show comment".
    const jobs = within(jobList).getAllByRole('button', { name: /^#/ })
    expect(jobs).toHaveLength(2)
    // jsdom has no CSS, so the block-level parts are not space-separated in its name computation
    // (and it trims the space that starts the count's hidden unit).
    expect(jobs[0]).toHaveAccessibleName(/^#2402\s*8:30 AM\s*5\s*employees\s*Henderson Remodel$/)
    expect(jobs[1]).toHaveAccessibleName(/^#2415\s*1:00 PM\s*2\s*employees\s*Lakeside Deck$/)
    expect(within(jobs[0]!).getByText('#2402')).toBeInTheDocument()
    expect(within(jobs[0]!).getByText('Henderson Remodel')).toBeInTheDocument()
    expect(within(jobs[0]!).getByText('8:30 AM')).toBeInTheDocument()
    expect(within(jobs[0]!).getByText('5')).toHaveTextContent(/^5 employees$/)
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
    // Absences come first (change absences-first-and-crew-count): the list precedes the first job.
    expect(follows(absences, jobList)).toBe(true)
    expect(follows(absences, jobs[0]!)).toBe(true)
  })

  // schedule-browsing "Tablet and desktop week grid" (change absences-first-and-crew-count, design.md Decision 2).
  describe('Absences before jobs in a column', () => {
    it('Monday shows its absences right under the date, before the first job', () => {
      setup()
      const column = screen.getByRole('region', { name: 'Monday, November 30' })
      const date = within(column).getByText('MON')
      const heading = within(column).getByRole('heading', { name: 'Absent (2)' })
      const absences = within(column).getByRole('list', { name: 'Absent (2)' })
      const firstJob = within(within(column).getByRole('list', { name: 'Jobs' })).getAllByRole('button', {
        name: /^#/,
      })[0]!
      // Order on the page: the date, the "Absent (2)" heading and its list, then the first job.
      expect(follows(date, heading)).toBe(true)
      expect(follows(heading, absences)).toBe(true)
      expect(follows(absences, firstJob)).toBe(true)
      // Right under the date: nothing (no job, no empty message) sits between the date head and them.
      const head = column.firstElementChild!
      expect(head).toContainElement(date)
      expect(head.nextElementSibling).toContainElement(absences)
      expect(head.nextElementSibling).not.toContainElement(firstJob)
    })

    it('a day with absences and no jobs shows them under the date, followed by the empty message', () => {
      setup({ day: makeDay('2026-12-03', [], MONDAY_ABSENCES.slice(0, 1)) })
      const column = screen.getByRole('region', { name: 'Thursday, December 3' })
      const absences = within(column).getByRole('list', { name: 'Absent (1)' })
      expect(follows(within(column).getByText('THU'), absences)).toBe(true)
      expect(follows(absences, within(column).getByText('No jobs'))).toBe(true)
    })

    it('the chosen employee\'s absence is highlighted in the block before the jobs', () => {
      setup({ highlightEmployeeId: 8 })
      const absences = screen.getByRole('list', { name: 'Absent (2)' })
      expect(within(absences).getByText('Hank Lee')).toHaveTextContent(/^Hank Lee \(you\)$/)
      expect(follows(absences, screen.getByRole('list', { name: 'Jobs' }))).toBe(true)
    })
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

  // schedule-browsing "Comment indicator on job cards", in the week grid.
  describe('Comment indicator on job cards', () => {
    function jobItem(number: string) {
      return screen.getByRole('button', { name: new RegExp(`^#${number}`) }).closest('li')!
    }

    it('Job with a comment / Job without a comment: only the card with a comment shows the icon', () => {
      setup()
      const jobList = screen.getByRole('list', { name: 'Jobs' })
      expect(within(jobList).getAllByRole('button', { name: 'Show comment' })).toHaveLength(1)
      expect(within(jobItem('2402')).getByRole('button', { name: 'Show comment' })).toBeInTheDocument()
      expect(within(jobItem('2415')).queryByRole('button', { name: 'Show comment' })).not.toBeInTheDocument()
    })

    it('Reading the comment: the icon shows the comment and does not select the job', async () => {
      const { user, onSelectEntry } = setup()
      await user.click(within(jobItem('2402')).getByRole('button', { name: 'Show comment' }))
      expect(screen.getByRole('dialog', { name: 'Comment' })).toHaveTextContent(JOB_2402.comment)
      expect(onSelectEntry).not.toHaveBeenCalled()
    })

    it('Closing the comment: Escape closes it and the column is unchanged', async () => {
      const { user, onSelectEntry } = setup({ selectedEntryId: 102 })
      await user.click(within(jobItem('2402')).getByRole('button', { name: 'Show comment' }))
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(onSelectEntry).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: /^#2415/ })).toHaveAttribute('aria-current', 'true')
    })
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
  // schedule-publication: Unpublished day notice, "Desktop week grid" (design.md Decision 3).
  describe('unpublished day', () => {
    const THURSDAY = '2026-12-03'
    const UNPUBLISHED = makeUnpublishedDay(THURSDAY)
    /** Defensive: a day marked unpublished that still carries records (buildWeek never builds one). */
    const UNPUBLISHED_WITH_RECORDS: Day = { ...MONDAY, date: THURSDAY, isPublished: false }

    function clockSvg(): string {
      const { container, unmount } = render(<Icon name="clock" />)
      const markup = container.querySelector('svg')!.innerHTML
      unmount()
      return markup
    }

    it('Desktop week grid: the column shows "Schedule not published yet" with the clock icon, and no job cards or absences', () => {
      const clock = clockSvg()
      setup({ day: UNPUBLISHED })
      const column = screen.getByRole('region', { name: 'Thursday, December 3' })
      const notice = within(column).getByText(UNPUBLISHED_DAY_MESSAGE)
      expect(notice.parentElement!.querySelector('svg')!.innerHTML).toBe(clock)
      expect(within(column).queryByRole('list')).not.toBeInTheDocument()
      expect(within(column).queryByText('No jobs')).not.toBeInTheDocument()
      expect(within(column).getByText('THU')).toBeInTheDocument()
    })

    it('renders no job cards, job count or absences even when the day still carries records', () => {
      setup({ day: UNPUBLISHED_WITH_RECORDS, today: '2026-12-02' })
      const column = screen.getByRole('region', { name: 'Thursday, December 3' })
      expect(within(column).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(column).queryByRole('list')).not.toBeInTheDocument()
      expect(within(column).queryByRole('button')).not.toBeInTheDocument()
      expect(within(column).queryByText('#2402')).not.toBeInTheDocument()
      expect(within(column).queryByText('Hank Lee')).not.toBeInTheDocument()
      // No count in the head: neither the number nor its screen-reader unit.
      expect(within(column).queryByText(/^jobs?$/)).not.toBeInTheDocument()
      expect(within(column).queryByText('2')).not.toBeInTheDocument()
    })

    it('ignores emptyMessage and hideEmptyWithAbsences: the notice replaces "Not scheduled"', () => {
      setup({ day: UNPUBLISHED, emptyMessage: 'Not scheduled', hideEmptyWithAbsences: true })
      expect(screen.getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(screen.queryByText('Not scheduled')).not.toBeInTheDocument()
    })

    it('Today not published: the column is still labeled "Today" and shows the notice', () => {
      setup({ day: UNPUBLISHED, today: THURSDAY })
      const column = screen.getByRole('region', { name: 'Thursday, December 3' })
      expect(within(column).getByText('Today')).toBeInTheDocument()
      expect(within(column).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    })

    // The Today highlight is styling with no ARIA equivalent beyond the "Today" label, so the classes are the behavior.
    it('Today not published: keeps the same Today highlight as a published today', () => {
      const { unmount } = render(<DayColumn day={makeDay(THURSDAY)} today={THURSDAY} onSelectEntry={vi.fn()} />)
      const published = screen.getByRole('region').className
      const otherDay = render(<DayColumn day={makeDay(THURSDAY)} today={TODAY} onSelectEntry={vi.fn()} />)
      const notToday = within(otherDay.container).getByRole('region').className
      otherDay.unmount()
      unmount()
      expect(published).not.toBe(notToday)

      setup({ day: UNPUBLISHED, today: THURSDAY })
      expect(screen.getByRole('region').className).toBe(published)
    })

    it('keeps the selected-day highlight', () => {
      setup({ day: UNPUBLISHED, highlighted: true })
      expect(screen.getByRole('region', { name: 'Thursday, December 3' })).toHaveAttribute('data-highlighted', 'true')
    })
  })
})
