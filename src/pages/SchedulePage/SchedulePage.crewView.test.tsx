import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addDays, formatWeekdayMonthDay, type IsoDate } from '../../lib/dates'
import { FIXTURE_REFS } from '../../mocks/fixture'
import {
  DESKTOP_WIDTH,
  FIXTURE,
  FRIDAY,
  JOB_2402_ID,
  JOB_2415_ID,
  MARIA_ID,
  MONDAY,
  PHONE_WIDTH,
  TODAY,
  TUESDAY,
  WEEK_DATES,
  dayColumn,
  dayRow,
  dismissDayPicker,
  employeeNameOf,
  findWeekList,
  jobCard,
  jobCardContainer,
  jobCardNumbers,
  jobNameOf,
  jobNumberOf,
  renderSchedulePage,
  scheduleOf,
  schedulesOn,
  setViewportWidth,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * SchedulePage, change day-view-all-names-and-comments, group 3 (task 3.4): the schedule-browsing
 * requirement "Crew view on the phone day view" end to end through the page (design.md Decisions 4
 * and 5): `useCrewView` (`sq.crewView`) -> `ScheduleContentProps` -> `PhoneSchedule` -> `DayAgenda`.
 * The grid ignores the crew view.
 *
 * Today is Wed Dec 2, 2026 (week Nov 29 - Dec 5). Fixture: Monday has job 2402 (comment, address,
 * a crew of 5 with supervisor Tamara Wells and Maria Lopez) and job 2415 (a crew of 4); Wednesday
 * has job 2418 without an address; Friday has job 2412 without crew. Next week's Thursday to
 * Saturday are unpublished. Every expectation is derived from the fixture.
 */

setupSchedulePageEnv()

const CREW_VIEW_KEY = 'sq.crewView'
const WEEK_URL = `/?week=${WEEK_DATES[0]}`
const dayUrl = (date: IsoDate, week: IsoDate = WEEK_DATES[0]!) => `/?week=${week}&day=${date}`
const MONDAY_NAME = formatWeekdayMonthDay(MONDAY)
const NUMBER_2402 = jobNumberOf(JOB_2402_ID)
const PANEL_2402 = `#${NUMBER_2402} ${jobNameOf(JOB_2402_ID)}`
const MONDAY_2402 = scheduleOf(JOB_2402_ID, MONDAY)
const MARIA = employeeNameOf(MARIA_ID)
const WEDNESDAY = TODAY
const EMPTY_ADDRESS_JOB_ID = FIXTURE_REFS.emptyAddressJobsId
/** A Friday job without crew (job 2412 in the fixture). */
const NO_CREW_SCHEDULE = schedulesOn(FRIDAY).find((schedule) => schedule.employeesIds.length === 0)
const NEXT_WEEK_START = addDays(WEEK_DATES[0]!, 7)
const UNPUBLISHED_THURSDAY = FIXTURE_REFS.unpublishedDates(TODAY)[0]!

// ---------------------------------------------------------------------------------------------
// Fixture-derived expectations
// ---------------------------------------------------------------------------------------------

interface ExpectedMember {
  id: number
  name: string
  title: string
  isSupervisor: boolean
  /** As the "+N" summary shows it ("Tamara W."). */
  short: string
}

function addressOf(jobsId: number): string {
  return FIXTURE.jobs.find((job) => job.jobsId === jobsId)?.address ?? ''
}

/** The crew of a schedule as the spec orders it: supervisors first, then by first name, then last name. */
function expectedCrew(employeesIds: number[]): ExpectedMember[] {
  return employeesIds
    .map((id): ExpectedMember => {
      const employee = FIXTURE.employees.find((candidate) => candidate.employeesId === id)
      if (!employee) return { id, name: `Employee #${id}`, title: '—', isSupervisor: false, short: `Employee #${id}` }
      return {
        id,
        name: `${employee.firstName} ${employee.lastName}`,
        title: employee.title.trim() || '—',
        isSupervisor: employee.title === 'Supervisor',
        short: `${employee.firstName} ${employee.lastName[0]}.`,
      }
    })
    .sort((a, b) => {
      if (a.isSupervisor !== b.isSupervisor) return a.isSupervisor ? -1 : 1
      const [aFirst, ...aLast] = a.name.split(' ')
      const [bFirst, ...bLast] = b.name.split(' ')
      return aFirst!.localeCompare(bFirst!) || aLast.join(' ').localeCompare(bLast.join(' '))
    })
}

// ---------------------------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------------------------

/** The day view's "All names" switch, or null. */
function crewSwitch(): HTMLElement | null {
  return screen.queryByRole('switch', { name: 'All names' })
}

function getCrewSwitch(): HTMLElement {
  const element = crewSwitch()
  if (!element) throw new Error('The "All names" switch is not shown')
  return element
}

/** Waits for the phone day view of `weekday` (e.g. "Monday"). */
function findAgenda(weekday: string) {
  return screen.findByRole('region', { name: new RegExp(`^${weekday}`) })
}

/** The whole card of `jobsId` inside `container` (the container of the card button). */
function cardOf(container: HTMLElement, jobsId: number): HTMLElement {
  return jobCardContainer(container, jobNumberOf(jobsId))
}

function isAfter(first: Node, second: Node): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

function dayNavButton(name: 'Next day' | 'Previous day') {
  return within(screen.getByRole('navigation', { name: 'Day navigation' })).getByRole('button', { name })
}

/**
 * The "All names" card: the address link under the name (when the job has one), then every crew
 * member's full name and title, in the spec order; no "+N" summary.
 */
function expectAllNamesCard(container: HTMLElement, jobsId: number, employeesIds: number[]) {
  const card = cardOf(container, jobsId)
  const button = jobCard(container, jobNumberOf(jobsId))
  const name = within(button).getByText(jobNameOf(jobsId))
  const address = addressOf(jobsId)

  const link = within(card).queryByRole('link')
  if (address.trim() === '') {
    expect(link).not.toBeInTheDocument()
  } else {
    expect(link).toHaveAccessibleName(address)
    expect(isAfter(name, link!)).toBe(true)
  }

  const crew = expectedCrew(employeesIds)
  if (crew.length === 0) {
    expect(within(card).getByText('No crew assigned')).toBeInTheDocument()
    expect(within(card).queryByRole('list')).not.toBeInTheDocument()
    return
  }
  const list = within(card).getByRole('list')
  if (link) expect(isAfter(link, list)).toBe(true)
  const items = within(list).getAllByRole('listitem')
  expect(items).toHaveLength(crew.length)
  crew.forEach((member, index) => {
    const item = items[index]!
    expect(within(item).getByText(member.name, { exact: false })).toBeInTheDocument()
    expect(within(item).getByText(member.title)).toBeInTheDocument()
  })
  // The summary's overflow is not shown.
  expect(within(card).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
  expect(within(card).queryByText(/^and \d+ more$/)).not.toBeInTheDocument()
}

/** The summary card: the first three short names and "+N" for the rest, no address, no crew list. */
function expectSummaryCard(container: HTMLElement, jobsId: number, employeesIds: number[]) {
  const card = cardOf(container, jobsId)
  const button = jobCard(container, jobNumberOf(jobsId))
  expect(within(card).queryByRole('link')).not.toBeInTheDocument()
  expect(within(card).queryByRole('list')).not.toBeInTheDocument()
  if (addressOf(jobsId).trim() !== '') expect(card).not.toHaveTextContent(addressOf(jobsId))

  const crew = expectedCrew(employeesIds)
  if (crew.length === 0) {
    expect(within(button).getByText('No crew assigned')).toBeInTheDocument()
    return
  }
  const visible = crew.slice(0, 3).map((member) => member.short)
  const extra = crew.length - visible.length
  expect(button).toHaveTextContent(visible.join(', '))
  if (extra > 0) {
    expect(within(button).getByText(`+${extra}`)).toBeInTheDocument()
    expect(within(button).getByText(`and ${extra} more`)).toBeInTheDocument()
  } else {
    expect(within(button).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
  }
  // No full names beyond the summary (e.g. "Tamara Wells").
  for (const member of crew) expect(card).not.toHaveTextContent(member.name)
}

// ---------------------------------------------------------------------------------------------

describe('fixture preconditions', () => {
  it('Monday 2402 has an address and a crew of more than three, with a supervisor and Maria', () => {
    expect(addressOf(JOB_2402_ID).trim()).not.toBe('')
    const crew = expectedCrew(MONDAY_2402.employeesIds)
    expect(crew.length).toBeGreaterThan(3)
    expect(crew[0]!.isSupervisor).toBe(true)
    expect(crew.some((member) => member.id === MARIA_ID)).toBe(true)
    expect(scheduleOf(JOB_2415_ID, TUESDAY).employeesIds).toContain(MARIA_ID)
  })

  it('Wednesday has the job without an address and Friday a job without crew', () => {
    expect(addressOf(EMPTY_ADDRESS_JOB_ID).trim()).toBe('')
    expect(schedulesOn(WEDNESDAY).some((schedule) => schedule.jobsId === EMPTY_ADDRESS_JOB_ID)).toBe(true)
    expect(NO_CREW_SCHEDULE).toBeDefined()
  })

  it('next week\'s Thursday is unpublished and has schedules', () => {
    expect(UNPUBLISHED_THURSDAY).toBe(addDays(NEXT_WEEK_START, 4))
    expect(FIXTURE.publishedDays.some((day) => day.date === UNPUBLISHED_THURSDAY)).toBe(false)
    expect(schedulesOn(UNPUBLISHED_THURSDAY).length).toBeGreaterThan(0)
  })
})

describe('Crew view on the phone day view', () => {
  it('Default view: on a first visit, a published day opens with "All names" on, the address under each name and every crew member with a title, supervisors first', async () => {
    const { user } = renderSchedulePage(WEEK_URL, { identity: null })
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    const agenda = await findAgenda('Monday')

    const toggle = getCrewSwitch()
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    // In the day view's summary line, outside the heading (its name is unchanged).
    expect(agenda).toContainElement(toggle)
    const heading = within(agenda).getByRole('heading', { level: 2 })
    expect(heading).not.toContainElement(toggle)
    expect(heading).not.toHaveAccessibleName(/All names/)
    expect(screen.getAllByRole('switch')).toEqual([toggle])

    const jobs = within(agenda).getByRole('list', { name: 'Jobs' })
    for (const schedule of schedulesOn(MONDAY)) expectAllNamesCard(jobs, schedule.jobsId, schedule.employeesIds)
    // Supervisors first: 2402's first crew row is its supervisor.
    const first = within(within(cardOf(jobs, JOB_2402_ID)).getByRole('list')).getAllByRole('listitem')[0]!
    expect(first).toHaveTextContent('Supervisor')

    // Nothing is written until the user uses the switch.
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBeNull()
  })

  it('Default view: a deep link to a published day opens with "All names" on', async () => {
    renderSchedulePage(dayUrl(MONDAY))
    await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')
  })

  it('Default view: an invalid stored value reads as unset, so "All names" is on', async () => {
    localStorage.setItem(CREW_VIEW_KEY, 'Summary')
    renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')
    expectAllNamesCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('Job without address or crew: with "All names" on, no address row, and "No crew assigned"', async () => {
    const { user } = renderSchedulePage(dayUrl(WEDNESDAY))
    let agenda = await findAgenda('Wednesday')
    const emptyAddress = scheduleOf(EMPTY_ADDRESS_JOB_ID, WEDNESDAY)
    expectAllNamesCard(agenda, EMPTY_ADDRESS_JOB_ID, emptyAddress.employeesIds)
    expect(within(cardOf(agenda, EMPTY_ADDRESS_JOB_ID)).queryByRole('link')).not.toBeInTheDocument()

    await user.click(dayNavButton('Next day'))
    await user.click(dayNavButton('Next day'))
    agenda = await findAgenda('Friday')
    expectAllNamesCard(agenda, NO_CREW_SCHEDULE!.jobsId, [])
  })

  it('Summary view: turning "All names" off shows the first names and "+N" on each card, without the address, and stores sq.crewView = summary', async () => {
    const { user } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')

    await user.click(getCrewSwitch())

    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('summary')
    const jobs = within(agenda).getByRole('list', { name: 'Jobs' })
    for (const schedule of schedulesOn(MONDAY)) expectSummaryCard(jobs, schedule.jobsId, schedule.employeesIds)
    const extra = MONDAY_2402.employeesIds.length - 3
    expect(within(jobCard(jobs, NUMBER_2402)).getByText(`+${extra}`)).toBeInTheDocument()
  })

  it('Summary view: turning "All names" back on shows every name again and stores sq.crewView = all', async () => {
    const { user } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    await user.click(getCrewSwitch())
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')

    await user.click(getCrewSwitch())

    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('all')
    expectAllNamesCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('Summary view: the switch toggles with the keyboard (Space)', async () => {
    const { user } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    getCrewSwitch().focus()

    await user.keyboard(' ')

    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    expectSummaryCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('View remembered: sq.crewView = summary opens the day view with the switch off and the summary', async () => {
    localStorage.setItem(CREW_VIEW_KEY, 'summary')
    renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    expectSummaryCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('View remembered: sq.crewView = all opens the day view with the switch on', async () => {
    localStorage.setItem(CREW_VIEW_KEY, 'all')
    renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')
    expectAllNamesCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('View remembered: after turning the switch off, reopening the application opens the day view with the switch off', async () => {
    const first = renderSchedulePage(WEEK_URL)
    await dismissDayPicker(first.user)
    await first.user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await findAgenda('Monday')
    await first.user.click(getCrewSwitch())
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    first.unmount()

    // A later visit: nothing but what the device stored (identity included) carries over.
    const { user } = renderSchedulePage(WEEK_URL, { identity: null })
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    expectSummaryCard(agenda, JOB_2402_ID, MONDAY_2402.employeesIds)
  })

  it('moving between days (header and week view) keeps the choice', async () => {
    const { user } = renderSchedulePage(dayUrl(MONDAY))
    await findAgenda('Monday')
    await user.click(getCrewSwitch())

    await user.click(dayNavButton('Next day'))
    const tuesday = await findAgenda('Tuesday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    const tuesday2415 = scheduleOf(JOB_2415_ID, TUESDAY)
    expectSummaryCard(tuesday, JOB_2415_ID, tuesday2415.employeesIds)

    await user.click(within(screen.getByRole('navigation', { name: 'Day navigation' })).getByRole('button', { name: 'Back to week view' }))
    await user.click(dayRow(await findWeekList(), formatWeekdayMonthDay(WEDNESDAY)))
    await findAgenda('Wednesday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('summary')
  })

  it.each([
    ['on', null],
    ['off', 'summary'],
  ] as const)('Card opens the detail: with the switch %s, activating the card opens that job\'s detail', async (_state, stored) => {
    if (stored) localStorage.setItem(CREW_VIEW_KEY, stored)
    const { user, params } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', stored ? 'false' : 'true')

    // On the job name, inside the card and away from the address and the comment icon.
    await user.click(within(jobCard(agenda, NUMBER_2402)).getByText(jobNameOf(JOB_2402_ID)))

    const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(sheet).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
    expect(params().get('entry')).toBe(String(MONDAY_2402.jobSchedulesId))
    expect(jobCard(screen.getByRole('region', { name: /^Monday/, hidden: true }), NUMBER_2402)).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('Card opens the detail: after toggling the switch on the page, activating a card still opens its detail', async () => {
    const { user, params } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    await user.click(getCrewSwitch())
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')

    await user.click(jobCard(agenda, NUMBER_2402))

    expect(await screen.findByRole('dialog', { name: PANEL_2402 })).toBeInTheDocument()
    expect(params().get('entry')).toBe(String(MONDAY_2402.jobSchedulesId))
  })

  it('Address opens the map: with the switch on, the address is a maps link in a new tab, and activating it does not open the detail', async () => {
    const { user, params } = renderSchedulePage(dayUrl(MONDAY))
    const agenda = await findAgenda('Monday')
    const link = within(cardOf(agenda, JOB_2402_ID)).getByRole('link', { name: addressOf(JOB_2402_ID) })
    const href = new URL(link.getAttribute('href')!)
    expect(href.origin + href.pathname).toBe('https://www.google.com/maps/search/')
    expect(href.searchParams.get('query')).toBe(addressOf(JOB_2402_ID))
    expect(link).toHaveAttribute('target', '_blank')

    // jsdom has no navigation: stop the link's default action, after checking it was the target.
    const linkClicks = vi.fn((event: MouseEvent) => event.preventDefault())
    document.addEventListener('click', linkClicks)
    try {
      await user.click(link)
      expect(linkClicks).toHaveBeenCalledTimes(1)
      expect(linkClicks.mock.calls[0]![0].target).toBe(link)
    } finally {
      document.removeEventListener('click', linkClicks)
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(params().get('entry')).toBeNull()
  })

  it('Highlighted employee in all names: the chosen employee is highlighted in place in the crew list and marked "(you)"', async () => {
    renderSchedulePage(dayUrl(MONDAY), { identity: MARIA_ID })
    const agenda = await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')
    const jobs = within(agenda).getByRole('list', { name: 'Jobs' })
    expectAllNamesCard(jobs, JOB_2402_ID, MONDAY_2402.employeesIds)

    const crew = expectedCrew(MONDAY_2402.employeesIds)
    const place = crew.findIndex((member) => member.id === MARIA_ID)
    const items = within(within(cardOf(jobs, JOB_2402_ID)).getByRole('list')).getAllByRole('listitem')
    // In place: at her position in the spec order, not moved to the front.
    expect(items[place]).toHaveTextContent(`${MARIA} (you)`)
    expect(items[place]!.firstElementChild).toHaveClass('text-me-highlight')
    expect(within(items[place]!).getByText('(you)', { exact: false })).toHaveClass('sr-only')
    items.forEach((item, index) => {
      if (index !== place) {
        expect(item).not.toHaveTextContent('(you)')
        expect(item.firstElementChild).not.toHaveClass('text-me-highlight')
      }
    })
    // Only Maria, only once on Monday's cards.
    expect(within(jobs).getAllByText(/\(you\)/)).toHaveLength(1)
  })

  it('Highlighted employee in all names: on Tuesday as well, the chosen employee is marked "(you)" in job 2415', async () => {
    renderSchedulePage(dayUrl(TUESDAY), { identity: MARIA_ID })
    const agenda = await findAgenda('Tuesday')
    const tuesday2415 = scheduleOf(JOB_2415_ID, TUESDAY)
    const crew = expectedCrew(tuesday2415.employeesIds)
    const place = crew.findIndex((member) => member.id === MARIA_ID)
    const items = within(within(cardOf(agenda, JOB_2415_ID)).getByRole('list')).getAllByRole('listitem')
    expect(items[place]).toHaveTextContent(`${MARIA} (you)`)
    expect(within(within(agenda).getByRole('list', { name: 'Jobs' })).getAllByText(/\(you\)/)).toHaveLength(1)
  })

  it('Unpublished day: the switch is not shown; it is back on a published day', async () => {
    const { user } = renderSchedulePage(dayUrl(UNPUBLISHED_THURSDAY, NEXT_WEEK_START))
    const agenda = await findAgenda('Thursday')
    expect(within(agenda).queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
    expect(crewSwitch()).not.toBeInTheDocument()
    expect(screen.queryAllByRole('switch')).toHaveLength(0)

    // The previous day (Wednesday) is published.
    await user.click(dayNavButton('Previous day'))
    await findAgenda('Wednesday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'true')

    await user.click(dayNavButton('Next day'))
    await findAgenda('Thursday')
    expect(crewSwitch()).not.toBeInTheDocument()
  })

  it('Unpublished day: the switch is not shown with a stored summary either', async () => {
    localStorage.setItem(CREW_VIEW_KEY, 'summary')
    renderSchedulePage(dayUrl(UNPUBLISHED_THURSDAY, NEXT_WEEK_START))
    await findAgenda('Thursday')
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('summary')
  })

  it('the phone week overview has no switch', async () => {
    const { user } = renderSchedulePage(WEEK_URL)
    await dismissDayPicker(user)
    await findWeekList()
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
  })
})

describe('the week grid ignores the crew view', () => {
  it.each([
    ['unset', null],
    ['summary', 'summary'],
  ] as const)('with sq.crewView %s: no switch, and every grid card lists its whole crew', async (_label, stored) => {
    if (stored) localStorage.setItem(CREW_VIEW_KEY, stored)
    renderSchedulePage(WEEK_URL, { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    expect(screen.queryAllByRole('switch')).toHaveLength(0)

    const monday = dayColumn(MONDAY_NAME)
    expect(jobCardNumbers(monday)).toContain(NUMBER_2402)
    const card = cardOf(monday, JOB_2402_ID)
    const crew = expectedCrew(MONDAY_2402.employeesIds)
    const items = within(within(card).getByRole('list')).getAllByRole('listitem')
    expect(items).toHaveLength(crew.length)
    crew.forEach((member, index) => expect(items[index]).toHaveTextContent(member.name))
    // Grid cards never show the address nor the summary.
    expect(within(card).queryByRole('link')).not.toBeInTheDocument()
    expect(within(card).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe(stored)
  })

  it('a switch choice made on the phone survives the layout switch to the grid and back', async () => {
    const { user } = renderSchedulePage(dayUrl(MONDAY))
    await findAgenda('Monday')
    await user.click(getCrewSwitch())

    setViewportWidth(DESKTOP_WIDTH)
    await waitFor(() => expect(screen.getAllByRole('region')).toHaveLength(7))
    expect(screen.queryAllByRole('switch')).toHaveLength(0)

    setViewportWidth(PHONE_WIDTH)
    await findAgenda('Monday')
    expect(getCrewSwitch()).toHaveAttribute('aria-checked', 'false')
  })
})
