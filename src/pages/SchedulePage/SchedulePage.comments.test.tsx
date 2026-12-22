import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatWeekdayMonthDay } from '../../lib/dates'
import {
  DESKTOP_WIDTH,
  FIXTURE,
  JOB_2402_ID,
  JOB_2415_ID,
  MONDAY,
  dayColumn,
  dayRow,
  dismissDayPicker,
  findWeekList,
  jobCard,
  jobNameOf,
  jobNumberOf,
  renderSchedulePage,
  scheduleOf,
  schedulesOn,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * SchedulePage, change day-view-all-names-and-comments, group 1 (task 1.8): the schedule-browsing
 * requirement "Comment indicator on job cards" on the phone day view and in the week grid, and the
 * comment placement in "Job detail" (design.md Decisions 6-9).
 *
 * Today is Wed Dec 2, 2026. The fixture scripts job 2402 on Monday with a comment and job 2415 on
 * Monday without one; every expectation is derived from the fixture.
 */

setupSchedulePageEnv()

const MONDAY_NAME = formatWeekdayMonthDay(MONDAY)
const MONDAY_2402 = scheduleOf(JOB_2402_ID, MONDAY)
const MONDAY_2415 = scheduleOf(JOB_2415_ID, MONDAY)
const NUMBER_2402 = jobNumberOf(JOB_2402_ID)
const NUMBER_2415 = jobNumberOf(JOB_2415_ID)
const PANEL_2402 = `#${NUMBER_2402} ${jobNameOf(JOB_2402_ID)}`
/** The comment as the app shows it: trimmed; a null comment is empty. */
const commentOf = (schedule: { scheduleComment: string | null }) => (schedule.scheduleComment ?? '').trim()
const COMMENT_2402 = commentOf(MONDAY_2402)
const ADDRESS_2402 = FIXTURE.jobs.find((job) => job.jobsId === JOB_2402_ID)!.address

/** The "Show comment" button of the job card with that number inside `container`, if any. */
function commentButtonOf(container: HTMLElement, number: string): HTMLElement | null {
  const item = jobCard(container, number).closest('li')!
  return within(item).queryByRole('button', { name: 'Show comment' })
}

/** Opens Monday's phone day view from the week overview. */
async function openMonday(user: ReturnType<typeof renderSchedulePage>['user']) {
  await user.click(dayRow(await findWeekList(), MONDAY_NAME))
  return screen.getByRole('region', { name: /^Monday/ })
}

describe('fixture preconditions', () => {
  it('Monday has job 2402 with a comment and an address, and job 2415 without a comment', () => {
    expect(ADDRESS_2402.trim()).not.toBe('')
    expect(COMMENT_2402).not.toBe('')
    expect(commentOf(MONDAY_2415)).toBe('')
  })
})

describe('Comment indicator on job cards: phone day view', () => {
  it('Job with a comment / Job without a comment: each card shows the icon only when its comment is not blank', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const agenda = await openMonday(user)
    const jobs = within(agenda).getByRole('list', { name: 'Jobs' })
    expect(commentButtonOf(jobs, NUMBER_2402)).toBeInTheDocument()
    expect(commentButtonOf(jobs, NUMBER_2415)).not.toBeInTheDocument()

    const withComment = schedulesOn(MONDAY).filter((schedule) => commentOf(schedule) !== '')
    expect(within(jobs).getAllByRole('button', { name: 'Show comment' })).toHaveLength(withComment.length)
  })

  it('Reading the comment: the icon shows the full comment and the job detail does not open', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const agenda = await openMonday(user)
    const indexBefore = history.index

    await user.click(commentButtonOf(agenda, NUMBER_2402)!)

    const popover = screen.getByRole('dialog', { name: 'Comment' })
    expect(popover).toHaveTextContent(COMMENT_2402)
    expect(screen.queryByRole('dialog', { name: PANEL_2402 })).not.toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toEqual([popover])
    expect(params().get('entry')).toBeNull()
    expect(history.index).toBe(indexBefore)
  })

  it('Closing the comment: Escape closes it and the day view is unchanged', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const agenda = await openMonday(user)
    const search = history.location.search
    const icon = commentButtonOf(agenda, NUMBER_2402)!
    await user.click(icon)
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: /^Monday/ })).toBeInTheDocument()
    expect(history.location.search).toBe(search)
    expect(params().get('day')).toBe(MONDAY)
    expect(params().get('entry')).toBeNull()
    await waitFor(() => expect(icon).toHaveFocus())
  })

  it('Closing the comment: a tap outside closes it without opening a job detail', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const agenda = await openMonday(user)
    const search = history.location.search
    await user.click(commentButtonOf(agenda, NUMBER_2402)!)

    // The card behind is inert while the popover is open; a browser targets the tap at <html>.
    const behind = within(agenda).getByRole('button', { name: new RegExp(`^#${NUMBER_2415}`), hidden: true })
    await expect(user.click(behind)).rejects.toThrow(/pointer-events: none/)
    await user.click(document.documentElement)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(history.location.search).toBe(search)
    expect(params().get('entry')).toBeNull()
    expect(screen.getByRole('region', { name: /^Monday/ })).toBeInTheDocument()
  })

  it('Card opens the detail: tapping the card outside its comment icon still opens the job sheet', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const agenda = await openMonday(user)
    await user.click(jobCard(agenda, NUMBER_2402))
    expect(await screen.findByRole('dialog', { name: PANEL_2402 })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Comment' })).not.toBeInTheDocument()
    expect(params().get('entry')).toBe(String(MONDAY_2402.jobSchedulesId))
  })
})

describe('Comment indicator on job cards: week grid', () => {
  it('Job with a comment / Job without a comment: the grid cards show the icon only when the comment is not blank', async () => {
    renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    const monday = dayColumn(MONDAY_NAME)
    expect(commentButtonOf(monday, NUMBER_2402)).toBeInTheDocument()
    expect(commentButtonOf(monday, NUMBER_2415)).not.toBeInTheDocument()
  })

  it('Reading the comment: the icon shows the full comment and the side panel does not open', async () => {
    const { user, params, history } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    await user.click(commentButtonOf(dayColumn(MONDAY_NAME), NUMBER_2402)!)

    const popover = screen.getByRole('dialog', { name: 'Comment' })
    expect(popover).toHaveTextContent(COMMENT_2402)
    expect(screen.getAllByRole('dialog')).toEqual([popover])
    expect(params().get('entry')).toBeNull()
    expect(history.index).toBe(0)
  })

  it('Closing the comment: Escape closes it and the grid is unchanged', async () => {
    const { user, params } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    await user.click(commentButtonOf(dayColumn(MONDAY_NAME), NUMBER_2402)!)

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getAllByRole('region')).toHaveLength(7)
    expect(params().get('entry')).toBeNull()
  })
})

describe('Job detail: the comment comes right after the address, before the crew', () => {
  it.each([
    ['phone sheet', undefined],
    ['desktop side panel', DESKTOP_WIDTH],
  ])('Full job detail (%s)', async (_, width) => {
    renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}&entry=${MONDAY_2402.jobSchedulesId}`, { width })
    const detail = await screen.findByRole('dialog', { name: PANEL_2402 })
    const commentHeading = within(detail).getByRole('heading', { level: 3, name: 'Comment' })
    const crewHeading = within(detail).getByRole('heading', { level: 3, name: /^Crew \(\d+\)$/ })
    const comment = within(detail).getByText(COMMENT_2402)
    const address = within(detail).getByRole('link', { name: ADDRESS_2402 })
    const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(address, commentHeading)).toBe(true)
    expect(follows(commentHeading, comment)).toBe(true)
    expect(follows(comment, crewHeading)).toBe(true)
    // No comment indicator inside the detail: the full comment is already there.
    expect(within(detail).queryByRole('button', { name: 'Show comment' })).not.toBeInTheDocument()
  })

  it('Empty comment: the detail of job 2415 on Monday has no comment section', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}&entry=${MONDAY_2415.jobSchedulesId}`)
    const detail = await screen.findByRole('dialog', { name: `#${NUMBER_2415} ${jobNameOf(JOB_2415_ID)}` })
    expect(within(detail).queryByRole('heading', { name: 'Comment' })).not.toBeInTheDocument()
    expect(within(detail).getByRole('heading', { level: 3, name: /^Crew \(\d+\)$/ })).toBeInTheDocument()
  })
})
