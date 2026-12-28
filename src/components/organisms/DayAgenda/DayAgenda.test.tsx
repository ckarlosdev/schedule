import { createRef } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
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
import { Icon } from '../../atoms/Icon'
import { swipe } from '../../../test/swipe'
import { DayAgenda, type DayAgendaProps } from './DayAgenda'

const TODAY = '2026-11-30'

function setup(props: Partial<DayAgendaProps> = {}) {
  const handlers = {
    onSelectEntry: vi.fn(),
    onPrevious: vi.fn(),
    onNext: vi.fn(),
  }
  render(<DayAgenda day={MONDAY} today={TODAY} {...handlers} {...props} />)
  return { ...handlers, user: userEvent.setup() }
}

/**
 * The job list's own items, in order (not the crew list items nested in `expanded` cards).
 */
function jobItems(): HTMLElement[] {
  const list = screen.getByRole('list', { name: 'Jobs' })
  return within(list)
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === list)
}

/**
 * The job cards' own buttons, in order. A card with a comment also holds a "Show comment" button
 * (change day-view-all-names-and-comments, design.md Decision 8); the card button's name starts with
 * the job number.
 */
function cards(): HTMLElement[] {
  return jobItems().map((item) => within(item).getByRole('button', { name: /^#/ }))
}

/** Whether `second` comes after `first` in the document. */
function follows(first: Node, second: Node): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}

/** The "All names" switch, if shown. */
function crewSwitch(): HTMLElement | null {
  return screen.queryByRole('switch', { name: 'All names' })
}

/** The "Show comment" button inside the job list item of `card`, if any. */
function commentOf(card: HTMLElement): HTMLElement | null {
  return within(card.closest('li')!).queryByRole('button', { name: 'Show comment' })
}

describe('DayAgenda', () => {
  // Change quieter-start-and-day-nav, design.md Decision 4: the head is only the summary line.
  describe('summary line (the day heading)', () => {
    it('the heading is named by the full date, the "Today" badge and the job count, and names the section', () => {
      setup()
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveAccessibleName('Monday, November 30, 2026 Today 2 jobs')
      expect(screen.getByRole('region')).toHaveAccessibleName('Monday, November 30, 2026 Today 2 jobs')
    })

    it('the full date is visually hidden: the header shows the date (sr-only is the behavior)', () => {
      setup()
      const heading = screen.getByRole('heading', { level: 2 })
      expect(within(heading).getByText('Monday, November 30, 2026')).toHaveClass('sr-only')
    })

    it('shows "Today · N jobs" on today: the badge, a decorative dot and the count', () => {
      setup()
      const heading = screen.getByRole('heading', { level: 2 })
      expect(within(heading).getByText('Today')).toBeInTheDocument()
      expect(within(heading).getByText('2 jobs')).not.toHaveClass('sr-only')
      expect(within(heading).getByText('·')).toHaveAttribute('aria-hidden', 'true')
    })

    it('the day heading is focusable from script only (tabindex -1), and headingRef receives it', async () => {
      const headingRef = createRef<HTMLElement>()
      const { user } = setup({ headingRef })
      const heading = screen.getByRole('heading', { level: 2, name: /^Monday, November 30, 2026/ })
      expect(heading).toHaveAttribute('tabindex', '-1')
      expect(headingRef.current).toBe(heading)
      headingRef.current!.focus()
      expect(heading).toHaveFocus()
      // Not in the tab order: Tab moves on to a control.
      await user.tab()
      expect(heading).not.toHaveFocus()
    })

    it('has no "Today" badge and no dot on another day: only the count shows', () => {
      setup({ today: '2026-12-02' })
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveAccessibleName('Monday, November 30, 2026 2 jobs')
      expect(screen.queryByText('Today')).not.toBeInTheDocument()
      expect(within(heading).queryByText('·')).not.toBeInTheDocument()
    })

    it.each([
      ['2 jobs', MONDAY, 'Monday, November 30, 2026 2 jobs'],
      ['1 job', makeDay('2026-12-01', [JOB_2402]), 'Tuesday, December 1, 2026 1 job'],
      ['0 jobs', makeDay('2026-12-04'), 'Friday, December 4, 2026 0 jobs'],
    ])('shows the job count (%s)', (count, day, name) => {
      setup({ day, today: '2026-12-02' })
      const heading = screen.getByRole('heading', { level: 2 })
      expect(within(heading).getByText(count)).toBeInTheDocument()
      expect(heading).toHaveAccessibleName(name)
    })

    it('One date on screen: the day view shows no visible date (no weekday title, no date subtitle)', () => {
      setup()
      // The only element whose own text holds the day's date or weekday is the hidden full date.
      const hiddenDate = within(screen.getByRole('heading', { level: 2 })).getByText('Monday, November 30, 2026')
      expect(screen.getAllByText(/(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}/)).toEqual([hiddenDate])
      expect(screen.getAllByText(/\bMonday\b/)).toEqual([hiddenDate])
      expect(screen.queryAllByText(/\b(Mon|Nov)\b/)).toHaveLength(0)
      expect(hiddenDate).toHaveClass('sr-only')
    })
  })

  describe('no navigation controls (they are in the app header)', () => {
    it('One date on screen: no "Back to week", "Week view", previous / next day or "Today" button', () => {
      setup()
      for (const name of [/back/i, /week view/i, /previous/i, /next/i, /today/i]) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
      }
    })

    it('the only buttons are the job cards and their comment icons', () => {
      setup()
      const [first, second] = cards()
      // Job 2402 has a comment; job 2415 has none.
      expect(screen.getAllByRole('button')).toEqual([first, commentOf(first!), second])
    })

    it('the "All names" switch is not a navigation control: with it, the buttons are still only the cards and their icons', () => {
      setup({ onCrewViewChange: vi.fn() })
      const [first, second] = cards()
      expect(screen.getAllByRole('button')).toEqual([first, commentOf(first!), second])
      expect(screen.getAllByRole('switch')).toEqual([crewSwitch()])
    })

    it('an unpublished day has no buttons at all', () => {
      setup({ day: makeUnpublishedDay('2026-12-03'), onCrewViewChange: vi.fn() })
      expect(screen.queryAllByRole('button')).toHaveLength(0)
      expect(screen.queryAllByRole('switch')).toHaveLength(0)
    })
  })

  describe('Opening a day', () => {
    it('lists each job with number, name, start time and every crew member\'s full name (default: all names)', () => {
      setup()
      const [first, second] = cards()
      expect(cards()).toHaveLength(2)
      const [firstItem, secondItem] = jobItems()

      expect(within(first!).getByText('#2402')).toBeInTheDocument()
      expect(within(first!).getByText('Henderson Remodel')).toBeInTheDocument()
      expect(within(first!).getByText('8:30 AM')).toBeInTheDocument()
      for (const name of ['Austin Brandt', 'Ben Tran', 'Cara Mendez', 'Dan Kim', 'Eva Lopez']) {
        expect(within(firstItem!).getByText(name)).toBeInTheDocument()
      }

      expect(within(second!).getByText('#2415')).toBeInTheDocument()
      expect(within(second!).getByText('Lakeside Deck')).toBeInTheDocument()
      expect(within(second!).getByText('1:00 PM')).toBeInTheDocument()
      expect(within(secondItem!).getByText('Frank Ortiz')).toBeInTheDocument()
      expect(within(secondItem!).getByText('Gina Park')).toBeInTheDocument()
    })

    it('with crewView="summary", lists each job with number, name, start time and the crew summary', () => {
      setup({ crewView: 'summary' })
      const [first, second] = cards()
      expect(cards()).toHaveLength(2)

      expect(within(first!).getByText('#2402')).toBeInTheDocument()
      expect(within(first!).getByText('Henderson Remodel')).toBeInTheDocument()
      expect(within(first!).getByText('8:30 AM')).toBeInTheDocument()
      expect(within(first!).getByText('Austin B., Ben T., Cara M.')).toBeInTheDocument()

      expect(within(second!).getByText('#2415')).toBeInTheDocument()
      expect(within(second!).getByText('Lakeside Deck')).toBeInTheDocument()
      expect(within(second!).getByText('1:00 PM')).toBeInTheDocument()
      expect(within(second!).getByText('Frank O., Gina P.')).toBeInTheDocument()
    })

    it('Large crew on a card: with "All names" off (summary), shows "+N" for the rest of the crew', () => {
      setup({ crewView: 'summary' })
      expect(within(cards()[0]!).getByText('+2')).toBeInTheDocument()
    })

    it('lists each absence with the employee name, absence type and comment', () => {
      setup()
      const items = within(screen.getByRole('list', { name: 'Absent (2)' })).getAllByRole('listitem')
      expect(items).toHaveLength(2)
      expect(items[0]).toHaveTextContent('Hank Lee')
      expect(items[0]).toHaveTextContent('Vacation')
      expect(items[0]).toHaveTextContent('Back on Thursday')
      expect(items[1]).toHaveTextContent('Ivy Moss')
      expect(items[1]).toHaveTextContent('Sick')
    })

    it('shows no absence list on a day without absences', () => {
      setup({ day: makeDay('2026-12-01', [JOB_2402]) })
      expect(screen.queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
    })

    // Change absences-first-and-crew-count, design.md Decision 1.
    it.each(['all', 'summary'] as const)(
      'the absences are listed right after the summary line, before the first job (crewView "%s")',
      (crewView) => {
        setup({ crewView, onCrewViewChange: vi.fn() })
        const heading = screen.getByRole('heading', { level: 2 })
        const control = crewSwitch()!
        const absencesHeading = screen.getByRole('heading', { level: 3, name: 'Absent (2)' })
        const absences = screen.getByRole('list', { name: 'Absent (2)' })
        const jobList = screen.getByRole('list', { name: 'Jobs' })
        const [firstCard] = cards()

        // Order: the summary line (heading and switch), "Absent (2)" and its list, then the jobs.
        expect(follows(heading, control)).toBe(true)
        expect(follows(control, absencesHeading)).toBe(true)
        expect(follows(absencesHeading, absences)).toBe(true)
        expect(follows(absences, jobList)).toBe(true)
        expect(follows(absences, firstCard!)).toBe(true)
        // Right after the summary line: the block that follows the summary row holds the absences.
        const summaryRow = heading.parentElement!
        expect(summaryRow).toContainElement(control)
        expect(summaryRow.nextElementSibling).toContainElement(absences)
        expect(summaryRow.nextElementSibling).not.toContainElement(jobList)
      },
    )

    it('Day with absences and no jobs: the absences come right after the summary line, then "No jobs"', () => {
      setup({ day: makeDay('2026-12-03', [], MONDAY_ABSENCES), today: '2026-12-02' })
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveAccessibleName('Thursday, December 3, 2026 0 jobs')
      const absences = screen.getByRole('list', { name: 'Absent (2)' })
      const empty = screen.getByText('No jobs')
      expect(follows(heading, absences)).toBe(true)
      expect(follows(absences, empty)).toBe(true)
      expect(heading.parentElement!.nextElementSibling).toContainElement(absences)
      expect(screen.queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
    })

    it('Day with absences and no jobs: in "My week" (hideEmptyWithAbsences) the absences stand alone after the summary line', () => {
      setup({
        day: makeDay('2026-12-03', [], MONDAY_ABSENCES.slice(0, 1)),
        emptyMessage: 'Not scheduled',
        hideEmptyWithAbsences: true,
      })
      const heading = screen.getByRole('heading', { level: 2 })
      const absences = screen.getByRole('list', { name: 'Absent (1)' })
      expect(heading.parentElement!.nextElementSibling).toContainElement(absences)
      expect(screen.queryByText('Not scheduled')).not.toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
    })
  })

  // schedule-browsing "Crew count on job cards": "Count in both crew views".
  describe('Crew count on job cards', () => {
    it.each(['all', 'summary'] as const)('Count in both crew views: each card shows its crew count (crewView "%s")', (crewView) => {
      setup({ crewView, onCrewViewChange: vi.fn() })
      const [first, second] = cards()
      // jsdom trims the space that starts the count's hidden unit, hence \s*.
      expect(first).toHaveAccessibleName(/^#2402\s*8:30 AM\s*5\s*employees\s*Henderson Remodel/)
      expect(second).toHaveAccessibleName(/^#2415\s*1:00 PM\s*2\s*employees\s*Lakeside Deck/)
      expect(within(first!).getByText('5')).toHaveTextContent(/^5 employees$/)
      expect(within(second!).getByText('2')).toHaveTextContent(/^2 employees$/)
    })

    it('Count in both crew views: turning the switch over keeps the count on the cards', () => {
      const props = { onCrewViewChange: vi.fn() }
      const { rerender } = render(
        <DayAgenda day={MONDAY} today={TODAY} onSelectEntry={vi.fn()} onPrevious={vi.fn()} onNext={vi.fn()} {...props} crewView="all" />,
      )
      expect(within(cards()[0]!).getByText('5')).toHaveTextContent(/^5 employees$/)
      rerender(
        <DayAgenda day={MONDAY} today={TODAY} onSelectEntry={vi.fn()} onPrevious={vi.fn()} onNext={vi.fn()} {...props} crewView="summary" />,
      )
      expect(within(cards()[0]!).getByText('5')).toHaveTextContent(/^5 employees$/)
      expect(within(cards()[0]!).getByText('+2')).toBeInTheDocument()
    })

    it('Job with one crew member / Job without crew: "1 employee" and "0 employees" on the day view', () => {
      const one = makeEntry({ id: 301, number: '2501', name: 'Solo Job', crew: JOB_2402.crew.slice(0, 1) })
      const none = makeEntry({ id: 302, number: '2502', name: 'Empty Job', crew: [] })
      setup({ day: makeDay('2026-11-30', [one, none]) })
      const [first, second] = cards()
      expect(within(first!).getByText('1')).toHaveTextContent(/^1 employee$/)
      expect(within(second!).getByText('0')).toHaveTextContent(/^0 employees$/)
    })
  })

  describe('job selection', () => {
    it('calls onSelectEntry with the entry id when a card is clicked', async () => {
      const { user, onSelectEntry } = setup()
      await user.click(cards()[1]!)
      expect(onSelectEntry).toHaveBeenCalledTimes(1)
      expect(onSelectEntry).toHaveBeenCalledWith(102)
    })

    it('marks only the selected entry card with aria-current', () => {
      setup({ selectedEntryId: 102 })
      const [first, second] = cards()
      expect(second).toHaveAttribute('aria-current', 'true')
      expect(first).not.toHaveAttribute('aria-current')
    })

    it('marks no card without a selected entry', () => {
      setup()
      for (const card of cards()) expect(card).not.toHaveAttribute('aria-current')
    })
  })

  // schedule-browsing "Comment indicator on job cards", on the phone day view.
  describe('Comment indicator on job cards', () => {
    it('Job with a comment / Job without a comment: only the card with a comment shows the icon', () => {
      setup()
      const [first, second] = cards()
      expect(commentOf(first!)).toBeInTheDocument()
      expect(commentOf(second!)).not.toBeInTheDocument()
      // The icon is not part of the card button.
      expect(first).not.toContainElement(commentOf(first!))
    })

    it('Reading the comment: the icon shows the comment and does not select the job', async () => {
      const { user, onSelectEntry } = setup()
      await user.click(commentOf(cards()[0]!)!)
      expect(screen.getByRole('dialog', { name: 'Comment' })).toHaveTextContent(JOB_2402.comment)
      expect(onSelectEntry).not.toHaveBeenCalled()
    })

    it('Closing the comment: Escape closes it and the day view is unchanged', async () => {
      const { user, onSelectEntry, onNext, onPrevious } = setup({ selectedEntryId: 102 })
      await user.click(commentOf(cards()[0]!)!)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(onSelectEntry).not.toHaveBeenCalled()
      expect(onNext).not.toHaveBeenCalled()
      expect(onPrevious).not.toHaveBeenCalled()
      expect(cards()[1]).toHaveAttribute('aria-current', 'true')
      expect(cards()).toHaveLength(2)
    })
  })

  // schedule-browsing "Crew view on the phone day view" (design.md Decision 4).
  describe('Crew view: the "All names" switch', () => {
    function setupWithSwitch(props: Partial<DayAgendaProps> = {}) {
      const onCrewViewChange = vi.fn()
      return { onCrewViewChange, ...setup({ onCrewViewChange, ...props }) }
    }

    it('Default view: on a published day the switch is shown, named "All names", and on by default', () => {
      setupWithSwitch()
      const control = crewSwitch()
      expect(control).toBeInTheDocument()
      expect(control).toHaveAttribute('aria-checked', 'true')
    })

    it('is off when crewView is "summary"', () => {
      setupWithSwitch({ crewView: 'summary' })
      expect(crewSwitch()).toHaveAttribute('aria-checked', 'false')
    })

    it('is shown on a published day without jobs', () => {
      setupWithSwitch({ day: makeDay('2026-12-04') })
      expect(crewSwitch()).toBeInTheDocument()
    })

    it('Unpublished day: the switch is not shown, even with onCrewViewChange (today or not)', () => {
      const day = makeUnpublishedDay('2026-12-03')
      setupWithSwitch({ day })
      expect(crewSwitch()).not.toBeInTheDocument()
      expect(screen.queryByRole('switch')).not.toBeInTheDocument()
      cleanup()
      setupWithSwitch({ day, today: '2026-12-03' })
      expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    })

    it('is not rendered without onCrewViewChange, even on a published day', () => {
      setup()
      expect(screen.queryByRole('switch')).not.toBeInTheDocument()
      cleanup()
      setup({ crewView: 'summary' })
      expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    })

    it('sits outside the heading, in the same row: the heading\'s accessible name is unchanged', () => {
      setupWithSwitch()
      const heading = screen.getByRole('heading', { level: 2 })
      const control = crewSwitch()!
      expect(heading).toHaveAccessibleName('Monday, November 30, 2026 Today 2 jobs')
      expect(screen.getByRole('region')).toHaveAccessibleName('Monday, November 30, 2026 Today 2 jobs')
      expect(heading).not.toContainElement(control)
      expect(heading.parentElement).toContainElement(control)
      expect(heading.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      // Before the job list.
      expect(
        control.compareDocumentPosition(screen.getByRole('list', { name: 'Jobs' })) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('the heading\'s accessible name is unchanged on another day and with the switch off', () => {
      setupWithSwitch({ today: '2026-12-02', crewView: 'summary' })
      expect(screen.getByRole('heading', { level: 2 })).toHaveAccessibleName('Monday, November 30, 2026 2 jobs')
    })

    it('Summary view: turning the switch off calls onCrewViewChange("summary")', async () => {
      const { user, onCrewViewChange } = setupWithSwitch()
      await user.click(crewSwitch()!)
      expect(onCrewViewChange).toHaveBeenCalledExactlyOnceWith('summary')
    })

    it('turning the switch on calls onCrewViewChange("all")', async () => {
      const { user, onCrewViewChange } = setupWithSwitch({ crewView: 'summary' })
      await user.click(crewSwitch()!)
      expect(onCrewViewChange).toHaveBeenCalledExactlyOnceWith('all')
    })

    it('toggles from the keyboard (Space) without selecting a job or changing the day', async () => {
      const { user, onCrewViewChange, onSelectEntry, onNext, onPrevious } = setupWithSwitch()
      crewSwitch()!.focus()
      await user.keyboard(' ')
      expect(onCrewViewChange).toHaveBeenCalledExactlyOnceWith('summary')
      expect(onSelectEntry).not.toHaveBeenCalled()
      expect(onNext).not.toHaveBeenCalled()
      expect(onPrevious).not.toHaveBeenCalled()
    })

    it('Default view: with crewView "all" (the default), each card shows the address under the name and every crew member\'s full name and title', () => {
      setupWithSwitch()
      const [first, second] = jobItems()
      const firstLink = within(first!).getByRole('link', { name: JOB_2402.address })
      expect(within(second!).getByRole('link', { name: JOB_2415.address })).toBeInTheDocument()
      expect(cards()[0]!.compareDocumentPosition(firstLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(first!).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Austin BrandtForeman',
        'Ben TranCarpenter',
        'Cara MendezLaborer',
        'Dan KimLaborer',
        'Eva LopezLaborer',
      ])
      expect(within(second!).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Frank OrtizForeman',
        'Gina ParkLaborer',
      ])
      expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument()
      expect(screen.queryByText('Austin B., Ben T., Cara M.')).not.toBeInTheDocument()
    })

    it('Summary view: with crewView "summary", each card shows the first names and "+N", and no address', () => {
      setupWithSwitch({ crewView: 'summary' })
      const [first, second] = cards()
      expect(within(first!).getByText('Austin B., Ben T., Cara M.')).toBeInTheDocument()
      expect(within(first!).getByText('+2')).toBeInTheDocument()
      expect(within(second!).getByText('Frank O., Gina P.')).toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(screen.queryByText(JOB_2402.address)).not.toBeInTheDocument()
      expect(screen.queryByText(JOB_2415.address)).not.toBeInTheDocument()
      // No crew lists inside the job items: the summary is plain text.
      for (const item of jobItems()) expect(within(item).queryByRole('list')).not.toBeInTheDocument()
    })

    it.each(['all', 'summary'] as const)('Card opens the detail (crewView "%s"): activating a card calls onSelectEntry', async (crewView) => {
      const { user, onSelectEntry } = setupWithSwitch({ crewView })
      await user.click(cards()[1]!)
      expect(onSelectEntry).toHaveBeenCalledExactlyOnceWith(102)
    })

    it('Address opens the map: activating a card\'s address does not select the job', async () => {
      const preventNavigation = (event: MouseEvent) => event.preventDefault()
      document.addEventListener('click', preventNavigation)
      try {
        const { user, onSelectEntry } = setupWithSwitch()
        await user.click(screen.getByRole('link', { name: JOB_2402.address }))
        expect(onSelectEntry).not.toHaveBeenCalled()
      } finally {
        document.removeEventListener('click', preventNavigation)
      }
    })

    it('Job without address or crew: its card shows no address row and "No crew assigned"', () => {
      const bare = makeEntry({ id: 300, number: '2500', address: '', crew: [] })
      setupWithSwitch({ day: makeDay('2026-11-30', [bare]) })
      const [item] = jobItems()
      expect(within(item!).queryByRole('link')).not.toBeInTheDocument()
      expect(within(item!).getByText('No crew assigned')).toBeInTheDocument()
    })
  })

  describe('empty day', () => {
    it('shows "No jobs" and no job list', () => {
      setup({ day: makeDay('2026-11-29') })
      expect(screen.getByText('No jobs')).toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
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
      expect(screen.queryByText('Not scheduled')).not.toBeInTheDocument()
      const list = screen.getByRole('list', { name: 'Absent (1)' })
      expect(within(list).getByText('Hank Lee')).toBeInTheDocument()
      expect(within(list).getByText('Vacation')).toBeInTheDocument()
      expect(within(list).getByText('Back on Thursday')).toBeInTheDocument()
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

    it('with hideEmptyWithAbsences, a day with jobs still lists them', () => {
      setup({ hideEmptyWithAbsences: true })
      expect(cards()).toHaveLength(2)
      expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
    })
  })

  // my-schedule: Highlight the chosen employee, in the cards and in the absences.
  describe('chosen employee', () => {
    it('summary: moves the chosen employee to the front of the card crew, highlighted', () => {
      setup({ highlightEmployeeId: 4, crewView: 'summary' })
      expect(cards()[0]).toHaveTextContent('Dan K. (you), Austin B., Ben T. +2')
      expect(cards()[1]).not.toHaveTextContent('(you)')
    })

    it('Highlighted employee in all names: highlighted in place in the crew list, marked "(you)"', () => {
      setup({ highlightEmployeeId: 4 })
      const [first, second] = jobItems()
      const crew = within(first!).getAllByRole('listitem')
      expect(crew.map((item) => item.textContent)).toEqual([
        'Austin BrandtForeman',
        'Ben TranCarpenter',
        'Cara MendezLaborer',
        'Dan Kim (you)Laborer',
        'Eva LopezLaborer',
      ])
      expect(within(crew[3]!).getByText(/\(you\)/)).toHaveClass('sr-only')
      expect(within(crew[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      expect(second).not.toHaveTextContent('(you)')
    })

    it('highlights the chosen employee in the absences', () => {
      setup({ highlightEmployeeId: 9 })
      const list = screen.getByRole('list', { name: 'Absent (2)' })
      expect(within(list).getByText('Ivy Moss')).toHaveTextContent(/^Ivy Moss \(you\)$/)
      expect(within(list).getByText('Hank Lee')).toHaveTextContent(/^Hank Lee$/)
    })

    // Employee filter for someone else: highlighted, but not "you".
    it('summary: forwards highlightIsSelf={false} to the cards: highlighted first, no " (you)"', () => {
      setup({ highlightEmployeeId: 4, highlightIsSelf: false, crewView: 'summary' })
      expect(cards()[0]).toHaveTextContent('Dan K., Austin B., Ben T. +2')
      expect(within(cards()[0]!).getByText('Dan K.')).toHaveClass('text-me-highlight')
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it('all names: forwards highlightIsSelf={false} to the cards: highlighted in place, no " (you)"', () => {
      setup({ highlightEmployeeId: 4, highlightIsSelf: false })
      const crew = within(jobItems()[0]!).getAllByRole('listitem')
      expect(crew[3]).toHaveTextContent(/^Dan KimLaborer$/)
      expect(within(crew[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it('forwards highlightIsSelf={false} to the absences: highlighted, no " (you)"', () => {
      setup({ highlightEmployeeId: 9, highlightIsSelf: false })
      const name = within(screen.getByRole('list', { name: 'Absent (2)' })).getByText('Ivy Moss')
      expect(name).toHaveTextContent(/^Ivy Moss$/)
      expect(name).toHaveClass('text-me-highlight')
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })
  })

  // schedule-publication: Unpublished day notice, "Phone day view" (design.md Decision 3).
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

    it('Phone day view: shows "Schedule not published yet" with the clock icon, and no job cards or absences', () => {
      const clock = clockSvg()
      setup({ day: UNPUBLISHED })
      const agenda = screen.getByRole('region', { name: /^Thursday/ })
      const notice = within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)
      expect(notice.parentElement!.querySelector('svg')!.innerHTML).toBe(clock)
      expect(within(agenda).queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
      expect(within(agenda).queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
      expect(within(agenda).queryByText('No jobs')).not.toBeInTheDocument()
    })

    it('renders no job cards or absences even when the day still carries records', () => {
      setup({ day: UNPUBLISHED_WITH_RECORDS })
      expect(screen.getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
      expect(screen.queryByText('#2402')).not.toBeInTheDocument()
      expect(screen.queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
      expect(screen.queryByText('Hank Lee')).not.toBeInTheDocument()
    })

    it('the summary line holds only the hidden date: no count and no dot', () => {
      setup({ day: UNPUBLISHED })
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveAccessibleName('Thursday, December 3, 2026')
      expect(within(heading).getByText('Thursday, December 3, 2026')).toHaveClass('sr-only')
      expect(screen.queryByText(/·/)).not.toBeInTheDocument()
      expect(screen.queryByText(/\b\d+ jobs?\b/)).not.toBeInTheDocument()
      expect(screen.getByRole('region')).toHaveAccessibleName('Thursday, December 3, 2026')
    })

    it('ignores emptyMessage and hideEmptyWithAbsences: the notice replaces "Not scheduled"', () => {
      setup({ day: UNPUBLISHED, emptyMessage: 'Not scheduled', hideEmptyWithAbsences: true })
      expect(screen.getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(screen.queryByText('Not scheduled')).not.toBeInTheDocument()
    })

    it('Today not published: the heading keeps its "Today" badge (no count, no dot) and the notice shows', () => {
      setup({ day: UNPUBLISHED, today: THURSDAY })
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveAccessibleName('Thursday, December 3, 2026 Today')
      expect(within(heading).getByText('Today')).toBeInTheDocument()
      expect(within(heading).queryByText('·')).not.toBeInTheDocument()
      expect(screen.getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    })

    it('a swipe still changes the day', () => {
      const { onNext, onPrevious } = setup({ day: UNPUBLISHED })
      swipe(screen.getByRole('region'), -200)
      expect(onNext).toHaveBeenCalledTimes(1)
      swipe(screen.getByRole('region'), 200)
      expect(onPrevious).toHaveBeenCalledTimes(1)
    })
  })

  describe('Swipe navigation', () => {
    it('a swipe left calls onNext (next day)', () => {
      const { onNext, onPrevious, onSelectEntry } = setup()
      swipe(screen.getByRole('region'), -200)
      expect(onNext).toHaveBeenCalledTimes(1)
      expect(onPrevious).not.toHaveBeenCalled()
      expect(onSelectEntry).not.toHaveBeenCalled()
    })

    it('a swipe right calls onPrevious (previous day)', () => {
      const { onNext, onPrevious } = setup()
      swipe(screen.getByRole('region'), 200)
      expect(onPrevious).toHaveBeenCalledTimes(1)
      expect(onNext).not.toHaveBeenCalled()
    })

    it('a swipe that starts on a job card still changes the day', () => {
      const { onNext } = setup()
      swipe(cards()[0]!, -200)
      expect(onNext).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['a short move left (30px)', -30, 0],
      ['a vertical scroll', 0, -200],
    ])('%s does nothing', (_, dx, dy) => {
      const { onNext, onPrevious } = setup()
      swipe(screen.getByRole('region'), dx, dy)
      expect(onNext).not.toHaveBeenCalled()
      expect(onPrevious).not.toHaveBeenCalled()
    })
  })
})
