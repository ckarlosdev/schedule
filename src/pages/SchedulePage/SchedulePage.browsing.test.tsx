import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import App from '../../App'
import { config } from '../../config'
import { formatFullDate, formatWeekRange, formatWeekdayMonthDay, formatWeekdayShortMonthDay } from '../../lib/dates'
import { swipe } from '../../test/swipe'
import {
  DESKTOP_WIDTH,
  FRIDAY,
  JOB_2402_ID,
  MONDAY,
  SATURDAY,
  SUNDAY,
  TODAY,
  WEEK_DATES,
  absencesOn,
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
  jobNumbersOn,
  renderSchedulePage,
  rowJobCount,
  scheduleOf,
  schedulesOn,
  setViewportWidth,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * SchedulePage, schedule-browsing spec (tasks 10.1 - 10.3): week navigation, Today, loading and
 * error states, the 768px layout switch, the phone drill-down (week -> day -> job sheet), the grid
 * side panel, and the view state in the URL (design.md Decisions 5 and 7).
 *
 * Today is Wednesday, Dec 2, 2026; the identity is stored as skipped, so the picker stays closed
 * and the full schedule ("Everyone") is shown.
 */

setupSchedulePageEnv()

const SCHEDULES_URL = `${config.jobManagementUrl}/api/v2/job-management/schedules`
const MONDAY_NAME = formatWeekdayMonthDay(MONDAY) // "Monday, November 30"
const MONDAY_2402 = scheduleOf(JOB_2402_ID, MONDAY)
const PANEL_2402 = `#${jobNumberOf(JOB_2402_ID)} ${jobNameOf(JOB_2402_ID)}`

/** Whether `second` comes after `first` in the document. */
function follows(first: Node, second: Node): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}

function rangeLabel() {
  return within(screen.getByRole('navigation', { name: 'Week navigation' })).getByText(/\d{4}$/)
}

/** The header's day navigator (phones with a day open; change quieter-start-and-day-nav). */
function dayNav() {
  return screen.getByRole('navigation', { name: 'Day navigation' })
}

describe('Sunday-to-Saturday week', () => {
  it('Opening the app on a Wednesday: shows the week of Sun Nov 29 - Sat Dec 5, 2026', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
    const rows = within(list).getAllByRole('button')
    expect(rows).toHaveLength(7)
    WEEK_DATES.forEach((date, index) => {
      expect(rows[index]!.getAttribute('aria-label')).toMatch(new RegExp(`^${formatWeekdayMonthDay(date)}[,:]`))
    })
    // No week in the URL: the current week is implicit.
    expect(params().get('week')).toBeNull()
  })

  it('Today is highlighted: only Wednesday, December 2 is labeled "Today" (phone)', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const list = await findWeekList()
    const today = dayRow(list, formatWeekdayMonthDay(TODAY))
    expect(today.getAttribute('aria-label')).toMatch(/^Wednesday, December 2, Today:/)
    expect(within(today).getByText('Today')).toBeInTheDocument()
    expect(within(list).getAllByText('Today')).toHaveLength(1)
  })

  it('Today is highlighted: only today\'s grid column is labeled "Today" (desktop)', async () => {
    renderSchedulePage('/', { width: DESKTOP_WIDTH })
    const column = await screen.findByRole('region', { name: formatWeekdayMonthDay(TODAY) })
    expect(within(column).getByText('Today')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getAllByText('Today')).toHaveLength(1)
  })
})

describe('Week navigation', () => {
  it('Next week: shows Dec 6 - Dec 12, 2026 and the header reads that range (replace, no new entry)', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await user.click(screen.getByRole('button', { name: 'Next week' }))

    expect(rangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
    const list = await findWeekList()
    expect(dayRow(list, 'Sunday, December 6')).toBeInTheDocument()
    expect(dayRow(list, 'Saturday, December 12')).toBeInTheDocument()
    expect(within(list).queryByText('Today')).not.toBeInTheDocument()
    expect(params().get('week')).toBe('2026-12-06')
    expect(history.index).toBe(0)
  })

  it('Previous week: shows Nov 22 - Nov 28, 2026', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(rangeLabel()).toHaveTextContent('Nov 22 - Nov 28, 2026')
    expect(dayRow(await findWeekList(), 'Sunday, November 22')).toBeInTheDocument()
    expect(params().get('week')).toBe('2026-11-22')
  })

  it('Back to today: from a week without today, "Today" shows the week containing today', async () => {
    const { user, params } = renderSchedulePage('/?week=2026-12-13')
    await dismissDayPicker(user)
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent('Dec 13 - Dec 19, 2026')

    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
    const list = await findWeekList()
    expect(dayRow(list, 'Wednesday, December 2').getAttribute('aria-label')).toMatch(/, Today:/)
    expect(params().get('week')).not.toBe('2026-12-13')
  })

  it('Swiping to the next week: a swipe left on the phone week overview shows the next week', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const list = await findWeekList()
    swipe(list, -120)
    await waitFor(() => expect(rangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026'))
  })
})

describe('Loading and errors', () => {
  it('shows the "Loading schedule" status, and no "No jobs", until the week loads', async () => {
    const { user } = renderSchedulePage('/')
    // On a phone the day picker opens over the loading week (design.md Risks: the modal covers the
    // skeleton), which hides the page from assistive technology until it is dismissed.
    expect(screen.getByRole('status', { name: 'Loading schedule', hidden: true })).toBeInTheDocument()
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
    await dismissDayPicker(user)
    await findWeekList()
    expect(screen.queryByRole('status', { name: 'Loading schedule' })).not.toBeInTheDocument()
  })

  it('a 500 shows the error with Retry (and no "No jobs"); a successful Retry shows the week', async () => {
    const { user } = renderSchedulePage('/', {
      handlers: [
        http.get(SCHEDULES_URL, () => HttpResponse.json({ message: 'boom' }, { status: 500 }), { once: true }),
      ],
    })
    await dismissDayPicker(user)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load the schedule.")
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Days of the week' })).not.toBeInTheDocument()
    // The header stays usable in the error state.
    expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled()

    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    const list = await findWeekList()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(rowJobCount(dayRow(list, MONDAY_NAME))).toBe(schedulesOn(MONDAY).length)
  })
})

describe('Unknown path', () => {
  it('redirects an unknown path to / and shows the schedule (memory router)', async () => {
    const { user, history } = renderSchedulePage('/no/such/page')
    await dismissDayPicker(user)
    await findWeekList()
    expect(history.location.pathname).toBe('/')
  })

  it('App.tsx: an unknown path redirects to / with a replace', async () => {
    localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
    window.history.replaceState(null, '', '/unknown/path')
    const lengthBefore = window.history.length
    render(<App />)
    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(window.history.length).toBe(lengthBefore)
    await dismissDayPicker(userEvent.setup())
    expect(await findWeekList()).toBeInTheDocument()
  })
})

describe('Layout switch at 768px (useMediaQuery)', () => {
  it('shows the phone week list below 768px and the seven-column grid from 768px, live', async () => {
    const { user } = renderSchedulePage('/', { width: 767 })
    await dismissDayPicker(user)
    await findWeekList()
    expect(screen.queryAllByRole('region')).toHaveLength(0)

    setViewportWidth(768)
    expect(screen.queryByRole('list', { name: 'Days of the week' })).not.toBeInTheDocument()
    const columns = screen.getAllByRole('region')
    expect(columns).toHaveLength(7)
    expect(columns.map((column) => column.getAttribute('aria-label'))).toEqual(WEEK_DATES.map(formatWeekdayMonthDay))

    setViewportWidth(767)
    expect(await findWeekList()).toBeInTheDocument()
    expect(screen.queryAllByRole('region')).toHaveLength(0)
  })
})

describe('Phone week overview', () => {
  it('Day with jobs and absences: the Monday row shows its job chips and the number of absences', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    const row = dayRow(await findWeekList(), MONDAY_NAME)
    const numbers = jobNumbersOn(MONDAY)
    const absent = absencesOn(MONDAY).length
    expect(absent).toBeGreaterThan(0)
    expect(row).toHaveAccessibleName(`${MONDAY_NAME}: ${numbers.length} jobs, ${absent} absent`)
    for (const number of numbers) expect(within(row).getByText(number)).toBeInTheDocument()
    expect(within(row).getByText(`${absent} off`)).toBeInTheDocument()
  })

  it('Day without jobs: the Sunday row shows "No jobs"', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    expect(schedulesOn(SUNDAY)).toHaveLength(0)
    const row = dayRow(await findWeekList(), formatWeekdayMonthDay(SUNDAY))
    expect(within(row).getByText('No jobs')).toBeInTheDocument()
  })
})

describe('Phone day view and job detail', () => {
  it('Opening a day: tapping Monday lists its jobs and absences (push)', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))

    const agenda = screen.getByRole('region', { name: /Monday/ })
    expect(jobCardNumbers(within(agenda).getByRole('list', { name: 'Jobs' })).sort()).toEqual(jobNumbersOn(MONDAY))
    const card = jobCard(agenda, jobNumberOf(JOB_2402_ID))
    expect(card).toHaveTextContent(jobNameOf(JOB_2402_ID))
    expect(card).toHaveTextContent('7:00 AM')
    // Crew names: "All names" is on by default (change day-view-all-names-and-comments).
    const cardCrew = within(jobCardContainer(agenda, jobNumberOf(JOB_2402_ID))).getByRole('list')
    for (const id of MONDAY_2402.employeesIds) {
      expect(within(cardCrew).getByText(employeeNameOf(id), { exact: false })).toBeInTheDocument()
    }

    const absences = absencesOn(MONDAY)
    const list = within(agenda).getByRole('list', { name: `Absent (${absences.length})` })
    for (const absence of absences) {
      const item = within(list).getByText(employeeNameOf(absence.employeesId)).closest('li')!
      expect(item).toHaveTextContent(absence.absenceType)
      if (absence.absenceComment) expect(item).toHaveTextContent(absence.absenceComment)
    }
    // The absences come right after the summary line, before the first job (change
    // absences-first-and-crew-count, design.md Decision 1).
    const jobList = within(agenda).getByRole('list', { name: 'Jobs' })
    expect(follows(within(agenda).getByRole('heading', { level: 2 }), list)).toBe(true)
    expect(follows(list, jobList)).toBe(true)
    // Crew count on job cards: the count follows the start time (jsdom trims the hidden unit's space).
    const crewCount = MONDAY_2402.employeesIds.length
    expect(card).toHaveAccessibleName(new RegExp(`7:00 AM\\s*${crewCount}\\s*employees?\\s*${jobNameOf(JOB_2402_ID)}`))
    expect(params().get('day')).toBe(MONDAY)
    expect(history.index).toBe(1)
  })

  it('"Week view" in the header returns to the week overview through history', async () => {
    const { user, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
    expect(await findWeekList()).toBeInTheDocument()
    expect(history.index).toBe(0)
  })

  it('browser Back from the day view returns to the week overview', async () => {
    const { user, back } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    back()
    expect(await findWeekList()).toBeInTheDocument()
  })

  it('Moving between days: the header\'s "Next day" on Saturday shows the following Sunday, the header reads it, and the week advances', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), formatWeekdayMonthDay(SATURDAY)))
    expect(screen.getByRole('region', { name: /^Saturday/ })).toBeInTheDocument()
    expect(dayNav()).toHaveTextContent(formatWeekdayShortMonthDay(SATURDAY))
    const indexBefore = history.index

    await user.click(within(dayNav()).getByRole('button', { name: 'Next day' }))
    const sunday = await screen.findByRole('region', { name: /^Sunday/ })
    expect(sunday).toHaveAccessibleName(/^Sunday, December 6, 2026\b/)
    expect(within(dayNav()).getByText('Sun, Dec 6')).toBeInTheDocument()
    expect(params().get('day')).toBe('2026-12-06')
    expect(params().get('week')).toBe('2026-12-06')
    // Stepping days replaces the entry.
    expect(history.index).toBe(indexBefore)

    await user.click(within(dayNav()).getByRole('button', { name: 'Previous day' }))
    expect(await screen.findByRole('region', { name: /^Saturday, December 5, 2026/ })).toBeInTheDocument()
    expect(within(dayNav()).getByText('Sat, Dec 5')).toBeInTheDocument()
    expect(params().get('week')).toBe('2026-11-29')
  })

  it('Full job detail: tapping a job opens the sheet with its crew; Close keeps the day view', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(jobCard(screen.getByRole('region', { name: /Monday/ }), jobNumberOf(JOB_2402_ID)))

    const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(sheet).getByRole('heading', { name: jobNameOf(JOB_2402_ID) })).toBeInTheDocument()
    const crew = within(sheet).getByRole('list', { name: 'Crew' })
    expect(within(crew).getAllByRole('listitem')).toHaveLength(MONDAY_2402.employeesIds.length)
    expect(params().get('entry')).toBe(String(MONDAY_2402.jobSchedulesId))

    await user.click(within(sheet).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: /Monday/ })).toBeInTheDocument()
    expect(params().get('entry')).toBeNull()
    expect(params().get('day')).toBe(MONDAY)
  })

  it('Back button closes the detail: the day view remains', async () => {
    const { user, back, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(jobCard(screen.getByRole('region', { name: /Monday/ }), jobNumberOf(JOB_2402_ID)))
    await screen.findByRole('dialog', { name: PANEL_2402 })

    back()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: /Monday/ })).toBeInTheDocument()
    expect(params().get('day')).toBe(MONDAY)
    expect(params().get('entry')).toBeNull()
  })

  it('Closing the sheet on a phone: Escape closes it and the previous view is unchanged', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(jobCard(screen.getByRole('region', { name: /Monday/ }), jobNumberOf(JOB_2402_ID)))
    await screen.findByRole('dialog', { name: PANEL_2402 })

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: /Monday/ })).toBeInTheDocument()
  })

  it('Sharing a job link (phone): an entry without a day opens the sheet over the week overview', async () => {
    const { user, history, params } = renderSchedulePage(`/?week=2026-11-29&entry=${MONDAY_2402.jobSchedulesId}`)
    const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(sheet).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Days of the week', hidden: true })).toBeInTheDocument()

    // Opened from a link: closing stays in the app (replace, no Back out of it).
    await user.click(within(sheet).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(history.index).toBe(0)
    expect(history.location.pathname).toBe('/')
    expect(params().get('entry')).toBeNull()
  })
})

// Change quieter-start-and-day-nav (schedule-browsing delta "Phone day view" and "Week navigation";
// design.md Decision 3): on phones with a day open, the header's nav row is the day navigator.
describe('Phone day view: day navigator in the header', () => {
  it('One date on screen: the header shows "Week view", the short date and previous / next day, without the week range or "Today"', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))

    const nav = dayNav()
    expect(within(screen.getByRole('banner')).getByRole('navigation', { name: 'Day navigation' })).toBe(nav)
    expect(within(nav).getByRole('button', { name: 'Back to week view' })).toHaveTextContent('Week view')
    expect(within(nav).getByText('Mon, Nov 30')).toHaveAttribute('aria-live', 'polite')
    expect(within(nav).getByRole('button', { name: 'Previous day' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: 'Next day' })).toBeInTheDocument()

    expect(screen.queryByRole('navigation', { name: 'Week navigation' })).not.toBeInTheDocument()
    expect(screen.queryByText(formatWeekRange(MONDAY))).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Today' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Previous week' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next week' })).not.toBeInTheDocument()
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
  })

  it('One date on screen: the day view shows the number of jobs, and no other date or navigation controls', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    const agenda = screen.getByRole('region', { name: /^Monday/ })
    const heading = within(agenda).getByRole('heading', { level: 2 })
    const count = schedulesOn(MONDAY).length

    expect(heading).toHaveAccessibleName(`${formatFullDate(MONDAY)} ${count} jobs`)
    expect(within(heading).getByText(`${count} jobs`)).toBeInTheDocument()
    // The full date is only for screen readers; nothing else in the day view shows a date.
    const hiddenDate = within(heading).getByText(formatFullDate(MONDAY))
    expect(hiddenDate).toHaveClass('sr-only')
    expect(within(agenda).getAllByText(/November 30|Nov 30/)).toEqual([hiddenDate])
    // The only buttons in the day view are its job cards and their comment icons, all in the job list.
    const cards = within(within(agenda).getByRole('list', { name: 'Jobs' })).getAllByRole('button')
    expect(within(agenda).getAllByRole('button')).toEqual(cards)
    for (const button of cards) expect(button).toHaveAccessibleName(/^(#|Show comment$)/)
    // The summary line may hold the "All names" switch (change day-view-all-names-and-comments),
    // which is not a navigation control; it is the day view's only other control, and the only
    // links are the job addresses.
    expect(within(agenda).getAllByRole('switch')).toEqual([within(agenda).getByRole('switch', { name: 'All names' })])
    expect(heading).not.toHaveAccessibleName(/All names/)
    for (const link of within(agenda).queryAllByRole('link')) {
      expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/www\.google\.com\/maps\/search\//))
    }
  })

  it('One date on screen (today): the day view shows "Today" and the count; the header has no "Today"', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), formatWeekdayMonthDay(TODAY)))
    const agenda = screen.getByRole('region', { name: /^Wednesday/ })
    const count = schedulesOn(TODAY).length
    const heading = within(agenda).getByRole('heading', { level: 2 })
    expect(heading).toHaveAccessibleName(`${formatFullDate(TODAY)} Today ${count} ${count === 1 ? 'job' : 'jobs'}`)
    expect(within(heading).getByText('Today')).toBeInTheDocument()
    expect(within(dayNav()).getByText('Wed, Dec 2')).toBeInTheDocument()
    // "Today" appears once on screen: the badge in the day view, not a header control.
    expect(screen.getAllByText('Today')).toEqual([within(heading).getByText('Today')])
    expect(within(screen.getByRole('banner')).queryByRole('button', { name: 'Today' })).not.toBeInTheDocument()
  })

  it('Returning to the week overview: "Week view" shows that day\'s week, and the header shows its range again', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), formatWeekdayMonthDay(SATURDAY)))
    // Into the next week from the header: Sunday, December 6.
    await user.click(within(dayNav()).getByRole('button', { name: 'Next day' }))
    await screen.findByRole('region', { name: /^Sunday/ })

    await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
    const list = await findWeekList()
    expect(dayRow(list, 'Sunday, December 6')).toBeInTheDocument()
    expect(dayRow(list, 'Saturday, December 12')).toBeInTheDocument()
    expect(rangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Day navigation' })).not.toBeInTheDocument()
    expect(params().get('day')).toBeNull()
    expect(params().get('week')).toBe('2026-12-06')
  })

  it('Returning to the week overview (same week): the header reads Nov 29 - Dec 5, 2026 again', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    expect(screen.queryByRole('navigation', { name: 'Week navigation' })).not.toBeInTheDocument()
    await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
  })

  it('the header label follows the day when the day view is swiped', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    swipe(screen.getByRole('region', { name: /^Monday/ }), -200)
    expect(await screen.findByRole('region', { name: /^Tuesday/ })).toBeInTheDocument()
    expect(within(dayNav()).getByText('Tue, Dec 1')).toBeInTheDocument()
  })

  it('a deep link with ?day= shows the day navigator on a phone', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${FRIDAY}`)
    expect(await screen.findByRole('region', { name: /^Friday/ })).toBeInTheDocument()
    expect(within(dayNav()).getByText(formatWeekdayShortMonthDay(FRIDAY))).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Week navigation' })).not.toBeInTheDocument()
  })

  it('while the week loads, the header already shows the day navigator', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}`)
    expect(screen.getByRole('status', { name: 'Loading schedule' })).toBeInTheDocument()
    expect(within(dayNav()).getByText('Mon, Nov 30')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: /^Monday/ })).toBeInTheDocument()
  })

  it('in the error state, the day navigator shows and its controls work (they only change the URL)', async () => {
    const { user, params } = renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}`, {
      handlers: [http.get(SCHEDULES_URL, () => HttpResponse.json({ message: 'boom' }, { status: 500 }))],
    })
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the schedule.")
    expect(within(dayNav()).getByText('Mon, Nov 30')).toBeInTheDocument()

    await user.click(within(dayNav()).getByRole('button', { name: 'Next day' }))
    expect(params().get('day')).toBe('2026-12-01')
    expect(within(dayNav()).getByText('Tue, Dec 1')).toBeInTheDocument()

    await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
    expect(params().get('day')).toBeNull()
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
  })

  it.each([
    ['768px', 768],
    ['1280px', DESKTOP_WIDTH],
  ])('Week range on a wide screen with a day selected (%s): the header shows the week range, previous / next week and "Today"', async (_, width) => {
    renderSchedulePage(`/?week=2026-11-29&day=${FRIDAY}`, { width })
    await screen.findByRole('region', { name: formatWeekdayMonthDay(FRIDAY) })
    const nav = screen.getByRole('navigation', { name: 'Week navigation' })
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
    expect(within(nav).getByRole('button', { name: 'Previous week' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: 'Next week' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Day navigation' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to week view' })).not.toBeInTheDocument()
  })

  it('Week range on a wide screen with a day selected: resizing across 768px swaps the navigators live', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${FRIDAY}`, { width: 767 })
    await screen.findByRole('region', { name: /^Friday/ })
    expect(within(dayNav()).getByText(formatWeekdayShortMonthDay(FRIDAY))).toBeInTheDocument()

    setViewportWidth(768)
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
    expect(screen.queryByRole('navigation', { name: 'Day navigation' })).not.toBeInTheDocument()

    setViewportWidth(767)
    expect(within(dayNav()).getByText(formatWeekdayShortMonthDay(FRIDAY))).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Week navigation' })).not.toBeInTheDocument()
  })
})

describe('Tablet and desktop week grid', () => {
  it('Desktop overview: seven columns side by side with jobs, start times, crews and absences', async () => {
    renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    expect(screen.getAllByRole('region')).toHaveLength(7)

    const monday = dayColumn(MONDAY_NAME)
    expect(jobCardNumbers(monday).sort()).toEqual(jobNumbersOn(MONDAY))
    const card = jobCardContainer(monday, jobNumberOf(JOB_2402_ID))
    expect(card).toHaveTextContent(jobNameOf(JOB_2402_ID))
    expect(card).toHaveTextContent('7:00 AM')
    for (const id of MONDAY_2402.employeesIds) expect(card).toHaveTextContent(employeeNameOf(id))
    for (const absence of absencesOn(MONDAY)) {
      expect(within(monday).getByText(employeeNameOf(absence.employeesId))).toBeInTheDocument()
    }
    // Crew counts on the grid cards (jsdom trims the hidden unit's space).
    expect(jobCard(monday, jobNumberOf(JOB_2402_ID))).toHaveAccessibleName(
      new RegExp(`7:00 AM\\s*${MONDAY_2402.employeesIds.length}\\s*employees?\\s*${jobNameOf(JOB_2402_ID)}`),
    )
  })

  it('Absences before jobs in a column: the Monday column shows its absences right under the date, before the first job', async () => {
    renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    const monday = dayColumn(MONDAY_NAME)
    const absences = within(monday).getByRole('list', { name: `Absent (${absencesOn(MONDAY).length})` })
    const jobList = within(monday).getByRole('list', { name: 'Jobs' })
    expect(follows(absences, jobList)).toBe(true)
    for (const number of jobNumbersOn(MONDAY)) expect(follows(absences, jobCard(monday, number))).toBe(true)
  })

  it('clicking a job opens the side panel (push); Escape closes it and the grid stays', async () => {
    const { user, params, history } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    await user.click(jobCard(dayColumn(MONDAY_NAME), jobNumberOf(JOB_2402_ID)))

    const panel = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(panel).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
    expect(params().get('entry')).toBe(String(MONDAY_2402.jobSchedulesId))
    expect(history.index).toBe(1)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getAllByRole('region')).toHaveLength(7)
    expect(params().get('entry')).toBeNull()
    expect(history.index).toBe(0)
  })

  it('browser Back closes the side panel and the grid stays', async () => {
    const { user, back } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: MONDAY_NAME })
    await user.click(jobCard(dayColumn(MONDAY_NAME), jobNumberOf(JOB_2402_ID)))
    await screen.findByRole('dialog', { name: PANEL_2402 })

    back()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getAllByRole('region')).toHaveLength(7)
  })

  it('a day parameter highlights only its column', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${FRIDAY}`, { width: DESKTOP_WIDTH })
    const friday = await screen.findByRole('region', { name: formatWeekdayMonthDay(FRIDAY) })
    expect(friday).toHaveAttribute('data-highlighted', 'true')
    const highlighted = screen.getAllByRole('region').filter((column) => column.hasAttribute('data-highlighted'))
    expect(highlighted).toEqual([friday])
  })

  it('Sharing a job link (desktop): the week of Nov 29 - Dec 5 opens with that job\'s detail', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}&entry=${MONDAY_2402.jobSchedulesId}`, {
      width: DESKTOP_WIDTH,
    })
    const panel = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(panel).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
  })
})

describe('View state in the URL', () => {
  it('Sharing a job link (phone, with day): the day view opens with that job\'s detail', async () => {
    renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}&entry=${MONDAY_2402.jobSchedulesId}`)
    const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(sheet).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /Monday/, hidden: true })).toBeInTheDocument()
    // A phone with a day open: the header shows the day navigator, not the week range.
    expect(
      within(screen.getByRole('navigation', { name: 'Day navigation', hidden: true })).getByText(
        formatWeekdayShortMonthDay(MONDAY),
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Week navigation', hidden: true })).not.toBeInTheDocument()
  })

  // With no valid day and no job, the phone day picker opens on load and is dismissed first.
  it.each([
    ['a malformed week', '/?week=2026-13-45', 'Nov 29 - Dec 5, 2026'],
    ['a malformed week and day', '/?week=garbage&day=nope', 'Nov 29 - Dec 5, 2026'],
  ])('Invalid URL parameters: %s shows the right week without an error', async (_, url, range) => {
    const { user } = renderSchedulePage(url)
    await dismissDayPicker(user)
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent(range)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  // A job in the URL opens no day picker, even when that job is not in the week.
  it.each([
    ['a valid week with a job not scheduled in it', '/?week=2026-12-06&entry=999999', 'Dec 6 - Dec 12, 2026'],
  ])('Invalid URL parameters: %s shows the right week without an error', async (_, url, range) => {
    renderSchedulePage(url)
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent(range)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
