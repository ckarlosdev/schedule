import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { config } from '../../config'
import {
  addDays,
  formatFullDate,
  formatWeekRange,
  formatWeekdayMonthDay,
  formatWeekdayShortMonthDay,
  type IsoDate,
} from '../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE } from '../../lib/schedule'
import { FIXTURE_REFS } from '../../mocks/fixture'
import {
  DESKTOP_WIDTH,
  FIXTURE,
  MARIA_ID,
  MONDAY,
  PHONE_WIDTH,
  TODAY,
  WEEK_DATES,
  absencesOn,
  dayColumn,
  dayRow,
  dismissDayPicker,
  findWeekList,
  jobCardNumbers,
  jobNumberOf,
  jobNumbersOn,
  renderSchedulePage,
  rowJobCount,
  schedulesOn,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * SchedulePage, schedule-publication spec (change brand-light-theme-published-days, task 3.4;
 * design.md Decisions 2-4) and the schedule-data delta "Published days unavailable": unpublished
 * days in the phone overview, the day view and the grid; in "My week", under a job filter and an
 * employee filter; an unpublished Today; a link to an entry on an unpublished day; and the
 * fail-closed error state when published-days fails.
 *
 * Today is Wed Dec 2, 2026. The fixture leaves next week's Thursday, Friday and Saturday unpublished
 * (`FIXTURE_REFS.unpublishedDates`); those days still have schedules and absences in the fixture, so
 * every expectation below is derived from the fixture and checks the gate.
 */

setupSchedulePageEnv()

const PUBLISHED_DAYS_URL = `${config.jobManagementUrl}/api/v2/job-management/published-days`

const NEXT_WEEK_START = addDays(WEEK_DATES[0]!, 7)
const NEXT_WEEK_DATES: IsoDate[] = WEEK_DATES.map((date) => addDays(date, 7))
const NEXT_WEEK_URL = `/?week=${NEXT_WEEK_START}`
const NEXT_MONDAY = NEXT_WEEK_DATES[1]!
const UNPUBLISHED: IsoDate[] = FIXTURE_REFS.unpublishedDates(TODAY)
const UNPUBLISHED_SET = new Set(UNPUBLISHED)
const NEXT_PUBLISHED = NEXT_WEEK_DATES.filter((date) => !UNPUBLISHED_SET.has(date))
const UNPUBLISHED_THURSDAY = UNPUBLISHED[0]!

const dayName = (date: IsoDate) => formatWeekdayMonthDay(date)
const unpublishedName = (date: IsoDate) => `${dayName(date)}: ${UNPUBLISHED_DAY_MESSAGE}`

function rangeLabel() {
  return within(screen.getByRole('navigation', { name: 'Week navigation' })).getByText(/\d{4}$/)
}

/** True when `employeeId` is on a crew on `date`. */
function worksOn(employeeId: number, date: IsoDate): boolean {
  return schedulesOn(date).some((schedule) => schedule.employeesIds.includes(employeeId))
}

/** A job scheduled on a published day and on an unpublished day of the next week. */
const SPLIT_JOB_ID = (() => {
  const id = FIXTURE.schedules
    .filter((schedule) => UNPUBLISHED_SET.has(schedule.date))
    .map((schedule) => schedule.jobsId)
    .find((jobsId) => NEXT_PUBLISHED.some((date) => schedulesOn(date).some((schedule) => schedule.jobsId === jobsId)))
  if (id === undefined) throw new Error('The fixture has no job across a published and an unpublished day')
  return id
})()

/** An active employee on crews on a published day and on an unpublished day of the next week (Maria first). */
const SPLIT_EMPLOYEE_ID = (() => {
  const candidates = [
    MARIA_ID,
    ...FIXTURE.employees.filter((employee) => employee.status === 'Active').map((employee) => employee.employeesId),
  ]
  const id = candidates.find(
    (employeeId) =>
      UNPUBLISHED.some((date) => worksOn(employeeId, date)) && NEXT_PUBLISHED.some((date) => worksOn(employeeId, date)),
  )
  if (id === undefined) throw new Error('The fixture has no employee across a published and an unpublished day')
  return id
})()

/** An employee absent on a published day and on an unpublished day of the next week (the scripted vacation). */
const SPLIT_ABSENT_ID = (() => {
  const absentOn = (date: IsoDate) => new Set(absencesOn(date).map((absence) => absence.employeesId))
  const id = [...absentOn(UNPUBLISHED_THURSDAY)].find((employeeId) =>
    NEXT_PUBLISHED.some((date) => absentOn(date).has(employeeId) && !worksOn(employeeId, date)),
  )
  if (id === undefined) throw new Error('The fixture has no absence across a published and an unpublished day')
  return id
})()

/** Every unpublished row reads the notice: no chips, no "N off", no "No jobs" / "Not scheduled". */
function expectUnpublishedRows(list: HTMLElement, hiddenNumbers: string[] = []) {
  for (const date of UNPUBLISHED) {
    const row = dayRow(list, dayName(date))
    expect(row).toHaveAccessibleName(unpublishedName(date))
    expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(within(row).queryByText('No jobs')).not.toBeInTheDocument()
    expect(within(row).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(within(row).queryByText(/\d+ off$/)).not.toBeInTheDocument()
    for (const number of hiddenNumbers) expect(within(row).queryByText(number)).not.toBeInTheDocument()
  }
}

/** Every unpublished grid column shows the notice and no job cards or absences. */
function expectUnpublishedColumns() {
  for (const date of UNPUBLISHED) {
    const column = dayColumn(dayName(date))
    expect(within(column).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(jobCardNumbers(column)).toEqual([])
    expect(within(column).queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
    expect(within(column).queryByText('No jobs')).not.toBeInTheDocument()
    expect(within(column).queryByText('Not scheduled')).not.toBeInTheDocument()
  }
}

describe('fixture preconditions', () => {
  it('next week\'s Thursday to Saturday are unpublished and still have schedules or absences', () => {
    expect(UNPUBLISHED).toEqual(NEXT_WEEK_DATES.slice(4))
    for (const date of UNPUBLISHED) {
      expect(FIXTURE.publishedDays.some((day) => day.date === date)).toBe(false)
      expect(schedulesOn(date).length + absencesOn(date).length).toBeGreaterThan(0)
    }
    expect(schedulesOn(UNPUBLISHED_THURSDAY).length).toBeGreaterThan(0)
    expect(absencesOn(UNPUBLISHED_THURSDAY).length).toBeGreaterThan(0)
    expect(schedulesOn(NEXT_MONDAY).length).toBeGreaterThan(0)
  })
})

describe('Unpublished day notice (Everyone)', () => {
  it('Phone week overview: next Thursday to Saturday show the notice; the published days keep their jobs and absences', async () => {
    const { user } = renderSchedulePage(NEXT_WEEK_URL)
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(rangeLabel()).toHaveTextContent(formatWeekRange(NEXT_WEEK_START))
    // All seven days stay in the week.
    expect(within(list).getAllByRole('button')).toHaveLength(7)

    expectUnpublishedRows(
      list,
      UNPUBLISHED.flatMap((date) => jobNumbersOn(date)),
    )
    expect(within(list).getAllByText(UNPUBLISHED_DAY_MESSAGE)).toHaveLength(UNPUBLISHED.length)

    for (const date of NEXT_PUBLISHED) {
      const row = dayRow(list, dayName(date))
      expect(rowJobCount(row)).toBe(schedulesOn(date).length)
      expect(row).not.toHaveAccessibleName(new RegExp(UNPUBLISHED_DAY_MESSAGE))
      const absences = absencesOn(date).length
      if (absences > 0) expect(within(row).getByText(`${absences} off`)).toBeInTheDocument()
    }
    const monday = dayRow(list, dayName(NEXT_MONDAY))
    for (const number of jobNumbersOn(NEXT_MONDAY)) expect(within(monday).getByText(number)).toBeInTheDocument()
  })

  // Change quieter-start-and-day-nav: the previous / next-day controls are now in the app header.
  it('Phone day view: the unpublished Thursday shows the notice and no job cards or absences; the header\'s day controls still work', async () => {
    const { user, params } = renderSchedulePage(NEXT_WEEK_URL)
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), dayName(UNPUBLISHED_THURSDAY)))

    let agenda = screen.getByRole('region', { name: /^Thursday/ })
    expect(params().get('day')).toBe(UNPUBLISHED_THURSDAY)
    expect(within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(within(agenda).queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
    expect(within(agenda).queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
    expect(within(agenda).queryByText('No jobs')).not.toBeInTheDocument()
    // The summary line is only the hidden date: no job count (design.md Decision 4).
    expect(within(agenda).getByRole('heading', { level: 2 })).toHaveAccessibleName(formatFullDate(UNPUBLISHED_THURSDAY))
    expect(within(agenda).queryByText(/\d+ jobs?$/)).not.toBeInTheDocument()

    const dayNav = screen.getByRole('navigation', { name: 'Day navigation' })
    expect(dayNav).toHaveTextContent(formatWeekdayShortMonthDay(UNPUBLISHED_THURSDAY))

    // Next day from the header: Friday, also unpublished.
    await user.click(within(dayNav).getByRole('button', { name: 'Next day' }))
    agenda = await screen.findByRole('region', { name: /^Friday/ })
    expect(params().get('day')).toBe(UNPUBLISHED[1])
    expect(within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(dayNav).toHaveTextContent(formatWeekdayShortMonthDay(UNPUBLISHED[1]!))

    // Back two days from the header: Wednesday is published and lists its jobs.
    await user.click(within(dayNav).getByRole('button', { name: 'Previous day' }))
    await screen.findByRole('region', { name: /^Thursday/ })
    await user.click(within(dayNav).getByRole('button', { name: 'Previous day' }))
    agenda = await screen.findByRole('region', { name: /^Wednesday/ })
    const wednesday = addDays(UNPUBLISHED_THURSDAY, -1)
    expect(params().get('day')).toBe(wednesday)
    expect(dayNav).toHaveTextContent(formatWeekdayShortMonthDay(wednesday))
    expect(within(agenda).queryByText(UNPUBLISHED_DAY_MESSAGE)).not.toBeInTheDocument()
    expect(jobCardNumbers(agenda).sort()).toEqual(jobNumbersOn(wednesday))
  })

  it('Desktop week grid: the unpublished columns show the notice and no job cards or absences', async () => {
    renderSchedulePage(NEXT_WEEK_URL, { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
    expect(screen.getAllByRole('region')).toHaveLength(7)

    expectUnpublishedColumns()
    for (const date of NEXT_PUBLISHED) {
      const column = dayColumn(dayName(date))
      expect(within(column).queryByText(UNPUBLISHED_DAY_MESSAGE)).not.toBeInTheDocument()
      expect(jobCardNumbers(column).sort()).toEqual(jobNumbersOn(date))
    }
  })
})

describe('Today not published', () => {
  /** published-days without today: the rest of the fixture's published days, range-filtered. */
  const withoutToday = http.get(PUBLISHED_DAYS_URL, ({ request }) => {
    const url = new URL(request.url)
    const from = url.searchParams.get('from') ?? ''
    const to = url.searchParams.get('to') ?? ''
    return HttpResponse.json(
      FIXTURE.publishedDays.filter((day) => day.date !== TODAY && from <= day.date && day.date <= to),
    )
  })

  it('phone: today is still labeled "Today" and shows the notice; its day view keeps the "Today" badge', async () => {
    const { user } = renderSchedulePage('/', { handlers: [withoutToday] })
    await dismissDayPicker(user)
    const list = await findWeekList()
    const today = dayRow(list, dayName(TODAY))
    expect(today).toHaveAccessibleName(`${dayName(TODAY)}, Today: ${UNPUBLISHED_DAY_MESSAGE}`)
    expect(within(today).getByText('Today')).toBeInTheDocument()
    expect(within(today).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(within(list).getAllByText('Today')).toHaveLength(1)
    // The other days of the week are unchanged.
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(schedulesOn(MONDAY).length)

    await user.click(today)
    const agenda = screen.getByRole('region', { name: /^Wednesday/ })
    expect(within(within(agenda).getByRole('heading', { level: 2 })).getByText('Today')).toBeInTheDocument()
    expect(within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(within(agenda).queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
  })

  it('desktop: today\'s column is still labeled "Today" and shows the notice', async () => {
    renderSchedulePage('/', { width: DESKTOP_WIDTH, handlers: [withoutToday] })
    const column = await screen.findByRole('region', { name: dayName(TODAY) })
    expect(within(column).getByText('Today')).toBeInTheDocument()
    expect(within(column).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(jobCardNumbers(column)).toEqual([])
    expect(within(screen.getByRole('main')).getAllByText('Today')).toHaveLength(1)
  })
})

describe('Unpublished days in modes and filters', () => {
  it('My week with an assignment on an unpublished day: the job is not shown and the day shows the notice', async () => {
    const employeeId = SPLIT_EMPLOYEE_ID
    const hiddenJobs = UNPUBLISHED.flatMap((date) => jobNumbersOn(date, (crew) => crew.includes(employeeId)))
    expect(hiddenJobs.length).toBeGreaterThan(0)

    const { user } = renderSchedulePage(NEXT_WEEK_URL, { identity: employeeId, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(within(screen.getByRole('radiogroup', { name: 'Schedule mode' })).getByRole('radio', { name: 'My week' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    expectUnpublishedRows(list, hiddenJobs)
    for (const date of NEXT_PUBLISHED) {
      const row = dayRow(list, dayName(date))
      const own = jobNumbersOn(date, (crew) => crew.includes(employeeId))
      expect(rowJobCount(row)).toBe(own.length)
      for (const number of own) expect(within(row).getByText(number)).toBeInTheDocument()
    }

    // The day view of that Thursday: the notice, not "Not scheduled" and not the job.
    const thursday = UNPUBLISHED.find((date) => worksOn(employeeId, date))!
    await user.click(dayRow(list, dayName(thursday)))
    const agenda = screen.getByRole('region', { name: new RegExp(`^${dayName(thursday).split(',')[0]}`) })
    expect(within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(within(agenda).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(jobCardNumbers(agenda)).toEqual([])
  })

  it('My week (grid): the employee\'s unpublished days show the notice and no cards', async () => {
    renderSchedulePage(NEXT_WEEK_URL, { identity: SPLIT_EMPLOYEE_ID, mode: 'mine', width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
    expectUnpublishedColumns()
    for (const date of NEXT_PUBLISHED) {
      expect(jobCardNumbers(dayColumn(dayName(date))).sort()).toEqual(
        jobNumbersOn(date, (crew) => crew.includes(SPLIT_EMPLOYEE_ID)),
      )
    }
  })

  it('My week with an absence on an unpublished day: the published day shows the absence, the unpublished one the notice', async () => {
    const employeeId = SPLIT_ABSENT_ID
    const { user } = renderSchedulePage(NEXT_WEEK_URL, { identity: employeeId, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expectUnpublishedRows(list)
    const absentPublished = NEXT_PUBLISHED.find((date) =>
      absencesOn(date).some((absence) => absence.employeesId === employeeId),
    )!
    const row = dayRow(list, dayName(absentPublished))
    expect(row).toHaveAccessibleName(new RegExp(`: 1 absent$`))
    expect(within(row).getByText('1 off')).toBeInTheDocument()
  })

  it('Job filter across a partially published week: the published day shows the job, the unpublished day the notice', async () => {
    const number = jobNumberOf(SPLIT_JOB_ID)
    const { user } = renderSchedulePage(`${NEXT_WEEK_URL}&job=${SPLIT_JOB_ID}`)
    await dismissDayPicker(user)
    const list = await findWeekList()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument())

    expectUnpublishedRows(list, [number])
    for (const date of NEXT_PUBLISHED) {
      const row = dayRow(list, dayName(date))
      const count = schedulesOn(date).filter((schedule) => schedule.jobsId === SPLIT_JOB_ID).length
      expect(rowJobCount(row)).toBe(count)
      if (count > 0) expect(within(row).getByText(number)).toBeInTheDocument()
      else expect(within(row).getByText('No jobs')).toBeInTheDocument()
    }
    // The job is on at least one published day of the week (fixture precondition).
    expect(NEXT_PUBLISHED.some((date) => within(dayRow(list, dayName(date))).queryByText(number))).toBe(true)
  })

  it('Job filter (grid): the unpublished columns show the notice, the published ones only the job', async () => {
    renderSchedulePage(`${NEXT_WEEK_URL}&job=${SPLIT_JOB_ID}`, { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument())
    expectUnpublishedColumns()
    for (const date of NEXT_PUBLISHED) {
      const count = schedulesOn(date).filter((schedule) => schedule.jobsId === SPLIT_JOB_ID).length
      expect(jobCardNumbers(dayColumn(dayName(date)))).toEqual(Array(count).fill(jobNumberOf(SPLIT_JOB_ID)))
    }
  })

  it('Employee filter across a partially published week: the unpublished days show the notice, not the employee\'s jobs', async () => {
    const employeeId = SPLIT_EMPLOYEE_ID
    const hiddenJobs = UNPUBLISHED.flatMap((date) => jobNumbersOn(date, (crew) => crew.includes(employeeId)))
    const { user } = renderSchedulePage(`${NEXT_WEEK_URL}&employee=${employeeId}`)
    await dismissDayPicker(user)
    const list = await findWeekList()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument())

    expectUnpublishedRows(list, hiddenJobs)
    for (const date of NEXT_PUBLISHED) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date, (crew) => crew.includes(employeeId)).length)
    }
  })

  it('Employee filter (grid): the unpublished columns show the notice; the published ones the employee\'s jobs', async () => {
    renderSchedulePage(`${NEXT_WEEK_URL}&employee=${SPLIT_EMPLOYEE_ID}`, { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument())
    expectUnpublishedColumns()
    for (const date of NEXT_PUBLISHED) {
      expect(jobCardNumbers(dayColumn(dayName(date))).sort()).toEqual(
        jobNumbersOn(date, (crew) => crew.includes(SPLIT_EMPLOYEE_ID)),
      )
    }
  })
})

describe('Links to entries on unpublished days', () => {
  const ENTRY = schedulesOn(UNPUBLISHED_THURSDAY)[0]!

  it.each([
    ['phone', PHONE_WIDTH],
    ['desktop', DESKTOP_WIDTH],
  ])('Shared link to a job on an unpublished day (%s): the week is displayed and no job detail opens', async (_, width) => {
    renderSchedulePage(`${NEXT_WEEK_URL}&entry=${ENTRY.jobSchedulesId}`, { width })
    if (width === DESKTOP_WIDTH) {
      await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
      expect(within(dayColumn(dayName(UNPUBLISHED_THURSDAY))).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    } else {
      const list = await findWeekList()
      expect(dayRow(list, dayName(UNPUBLISHED_THURSDAY))).toHaveAccessibleName(unpublishedName(UNPUBLISHED_THURSDAY))
    }
    expect(rangeLabel()).toHaveTextContent(formatWeekRange(NEXT_WEEK_START))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('a link with the entry and its unpublished day opens that day view with the notice and no detail', async () => {
    renderSchedulePage(`${NEXT_WEEK_URL}&day=${UNPUBLISHED_THURSDAY}&entry=${ENTRY.jobSchedulesId}`)
    const agenda = await screen.findByRole('region', { name: /^Thursday/ })
    expect(within(agenda).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Published days unavailable (fail closed)', () => {
  /** Fails the displayed week's published-days request once; later requests reach the fixture handler. */
  function failPublishedDaysOnce(from: IsoDate) {
    let failed = false
    return http.get(PUBLISHED_DAYS_URL, ({ request }) => {
      if (failed || new URL(request.url).searchParams.get('from') !== from) return undefined
      failed = true
      return HttpResponse.json({ message: 'boom' }, { status: 500 })
    })
  }

  it('phone: a published-days 500 shows the error with Retry and no day data or notices; Retry shows the week', async () => {
    const { user } = renderSchedulePage(NEXT_WEEK_URL, { handlers: [failPublishedDaysOnce(NEXT_WEEK_START)] })
    await dismissDayPicker(user)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load the schedule.")
    expect(screen.queryByRole('list', { name: 'Days of the week' })).not.toBeInTheDocument()
    expect(screen.queryByText(UNPUBLISHED_DAY_MESSAGE)).not.toBeInTheDocument()
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()
    for (const number of jobNumbersOn(NEXT_MONDAY)) expect(screen.queryByText(number)).not.toBeInTheDocument()
    expect(screen.queryByText(/\d+ off$/)).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    const list = await findWeekList()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expectUnpublishedRows(list)
    expect(rowJobCount(dayRow(list, dayName(NEXT_MONDAY)))).toBe(schedulesOn(NEXT_MONDAY).length)
  })

  it('desktop: a published-days 500 shows the error and no columns; Retry shows the grid', async () => {
    const { user } = renderSchedulePage(NEXT_WEEK_URL, {
      width: DESKTOP_WIDTH,
      handlers: [failPublishedDaysOnce(NEXT_WEEK_START)],
    })
    const alert = await screen.findByRole('alert')
    expect(screen.queryAllByRole('region')).toHaveLength(0)
    expect(screen.queryByText(UNPUBLISHED_DAY_MESSAGE)).not.toBeInTheDocument()
    expect(screen.queryByText('No jobs')).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    await screen.findByRole('region', { name: dayName(NEXT_MONDAY) })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expectUnpublishedColumns()
    expect(jobCardNumbers(dayColumn(dayName(NEXT_MONDAY))).sort()).toEqual(jobNumbersOn(NEXT_MONDAY))
  })
})
