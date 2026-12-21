import { createRef } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'
import { JOB_2402, MONDAY, MONDAY_ABSENCES, makeDay, makeUnpublishedDay } from '../../../test/scheduleData'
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
 * The compact job cards' own buttons, in order. A card with a comment also holds a "Show comment"
 * button (change day-view-all-names-and-comments, design.md Decision 8); the card button's name
 * starts with the job number.
 */
function cards(): HTMLElement[] {
  return within(screen.getByRole('list', { name: 'Jobs' }))
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('button', { name: /^#/ }))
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

    it('an unpublished day has no buttons at all', () => {
      setup({ day: makeUnpublishedDay('2026-12-03') })
      expect(screen.queryAllByRole('button')).toHaveLength(0)
    })
  })

  describe('Opening a day', () => {
    it('lists each job as a compact card with number, name, start time and crew names', () => {
      setup()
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

    it('Large crew on a card: shows "+N" for the rest of the crew', () => {
      setup()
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
    it('moves the chosen employee to the front of the card crew, highlighted', () => {
      setup({ highlightEmployeeId: 4 })
      expect(cards()[0]).toHaveTextContent('Dan K. (you), Austin B., Ben T. +2')
      expect(cards()[1]).not.toHaveTextContent('(you)')
    })

    it('highlights the chosen employee in the absences', () => {
      setup({ highlightEmployeeId: 9 })
      const list = screen.getByRole('list', { name: 'Absent (2)' })
      expect(within(list).getByText('Ivy Moss')).toHaveTextContent(/^Ivy Moss \(you\)$/)
      expect(within(list).getByText('Hank Lee')).toHaveTextContent(/^Hank Lee$/)
    })

    // Employee filter for someone else: highlighted, but not "you".
    it('forwards highlightIsSelf={false} to the cards: highlighted first, no " (you)"', () => {
      setup({ highlightEmployeeId: 4, highlightIsSelf: false })
      expect(cards()[0]).toHaveTextContent('Dan K., Austin B., Ben T. +2')
      expect(within(cards()[0]!).getByText('Dan K.')).toHaveClass('text-me-highlight')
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
