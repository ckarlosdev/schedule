import { render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import App from '../../App'
import { config } from '../../config'
import { formatWeekdayMonthDay } from '../../lib/dates'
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

function rangeLabel() {
  return within(screen.getByRole('navigation', { name: 'Week navigation' })).getByText(/\d{4}$/)
}

describe('Sunday-to-Saturday week', () => {
  it('Opening the app on a Wednesday: shows the week of Sun Nov 29 - Sat Dec 5, 2026', async () => {
    const { params } = renderSchedulePage('/')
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
    renderSchedulePage('/')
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
    await findWeekList()
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(rangeLabel()).toHaveTextContent('Nov 22 - Nov 28, 2026')
    expect(dayRow(await findWeekList(), 'Sunday, November 22')).toBeInTheDocument()
    expect(params().get('week')).toBe('2026-11-22')
  })

  it('Back to today: from a week without today, "Today" shows the week containing today', async () => {
    const { user, params } = renderSchedulePage('/?week=2026-12-13')
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent('Dec 13 - Dec 19, 2026')

    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
    const list = await findWeekList()
    expect(dayRow(list, 'Wednesday, December 2').getAttribute('aria-label')).toMatch(/, Today:/)
    expect(params().get('week')).not.toBe('2026-12-13')
  })

  it('Swiping to the next week: a swipe left on the phone week overview shows the next week', async () => {
    renderSchedulePage('/')
    const list = await findWeekList()
    swipe(list, -120)
    await waitFor(() => expect(rangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026'))
  })
})

describe('Loading and errors', () => {
  it('shows the "Loading schedule" status, and no "No jobs", until the week loads', async () => {
    renderSchedulePage('/')
    expect(screen.getByRole('status', { name: 'Loading schedule' })).toBeInTheDocument()
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
    await findWeekList()
    expect(screen.queryByRole('status', { name: 'Loading schedule' })).not.toBeInTheDocument()
  })

  it('a 500 shows the error with Retry (and no "No jobs"); a successful Retry shows the week', async () => {
    const { user } = renderSchedulePage('/', {
      handlers: [
        http.get(SCHEDULES_URL, () => HttpResponse.json({ message: 'boom' }, { status: 500 }), { once: true }),
      ],
    })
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
    const { history } = renderSchedulePage('/no/such/page')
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
    expect(await findWeekList()).toBeInTheDocument()
  })
})

describe('Layout switch at 768px (useMediaQuery)', () => {
  it('shows the phone week list below 768px and the seven-column grid from 768px, live', async () => {
    renderSchedulePage('/', { width: 767 })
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
    renderSchedulePage('/')
    const row = dayRow(await findWeekList(), MONDAY_NAME)
    const numbers = jobNumbersOn(MONDAY)
    const absent = absencesOn(MONDAY).length
    expect(absent).toBeGreaterThan(0)
    expect(row).toHaveAccessibleName(`${MONDAY_NAME}: ${numbers.length} jobs, ${absent} absent`)
    for (const number of numbers) expect(within(row).getByText(number)).toBeInTheDocument()
    expect(within(row).getByText(`${absent} off`)).toBeInTheDocument()
  })

  it('Day without jobs: the Sunday row shows "No jobs"', async () => {
    renderSchedulePage('/')
    expect(schedulesOn(SUNDAY)).toHaveLength(0)
    const row = dayRow(await findWeekList(), formatWeekdayMonthDay(SUNDAY))
    expect(within(row).getByText('No jobs')).toBeInTheDocument()
  })
})

describe('Phone day view and job detail', () => {
  it('Opening a day: tapping Monday lists its jobs and absences (push)', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))

    const agenda = screen.getByRole('region', { name: /Monday/ })
    expect(jobCardNumbers(within(agenda).getByRole('list', { name: 'Jobs' })).sort()).toEqual(jobNumbersOn(MONDAY))
    const card = jobCard(agenda, jobNumberOf(JOB_2402_ID))
    expect(card).toHaveTextContent(jobNameOf(JOB_2402_ID))
    expect(card).toHaveTextContent('7:00 AM')

    const absences = absencesOn(MONDAY)
    const list = within(agenda).getByRole('list', { name: `Absent (${absences.length})` })
    for (const absence of absences) {
      const item = within(list).getByText(employeeNameOf(absence.employeesId)).closest('li')!
      expect(item).toHaveTextContent(absence.absenceType)
      if (absence.absenceComment) expect(item).toHaveTextContent(absence.absenceComment)
    }
    expect(params().get('day')).toBe(MONDAY)
    expect(history.index).toBe(1)
  })

  it('"Back to week" returns to the week overview through history', async () => {
    const { user, history } = renderSchedulePage('/')
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(screen.getByRole('button', { name: 'Back to week' }))
    expect(await findWeekList()).toBeInTheDocument()
    expect(history.index).toBe(0)
  })

  it('browser Back from the day view returns to the week overview', async () => {
    const { user, back } = renderSchedulePage('/')
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    back()
    expect(await findWeekList()).toBeInTheDocument()
  })

  it('Moving between days: "Next day" on Saturday shows the following Sunday and advances the week', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await user.click(dayRow(await findWeekList(), formatWeekdayMonthDay(SATURDAY)))
    expect(screen.getByRole('region', { name: /Saturday/ })).toBeInTheDocument()
    const indexBefore = history.index

    await user.click(screen.getByRole('button', { name: 'Next day' }))
    const sunday = await screen.findByRole('region', { name: /Sunday/ })
    expect(sunday).toHaveTextContent('December 6, 2026')
    expect(rangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
    expect(params().get('day')).toBe('2026-12-06')
    expect(params().get('week')).toBe('2026-12-06')
    // Stepping days replaces the entry.
    expect(history.index).toBe(indexBefore)

    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(await screen.findByRole('region', { name: /Saturday/ })).toHaveTextContent('December 5, 2026')
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
  })

  it('Full job detail: tapping a job opens the sheet with its crew; Close keeps the day view', async () => {
    const { user, params } = renderSchedulePage('/')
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
    expect(rangeLabel()).toHaveTextContent('Nov 29 - Dec 5, 2026')
  })

  it.each([
    ['a malformed week', '/?week=2026-13-45', 'Nov 29 - Dec 5, 2026'],
    ['a malformed week and day', '/?week=garbage&day=nope', 'Nov 29 - Dec 5, 2026'],
    ['a valid week with a job not scheduled in it', '/?week=2026-12-06&entry=999999', 'Dec 6 - Dec 12, 2026'],
  ])('Invalid URL parameters: %s shows the right week without an error', async (_, url, range) => {
    renderSchedulePage(url)
    await findWeekList()
    expect(rangeLabel()).toHaveTextContent(range)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
