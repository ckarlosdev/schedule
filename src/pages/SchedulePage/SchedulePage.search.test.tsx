import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addDays, formatWeekdayMonthDay, type IsoDate } from '../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE } from '../../lib/schedule'
import { FIXTURE_REFS } from '../../mocks/fixture'
import {
  DANIEL_ID,
  DESKTOP_WIDTH,
  FIXTURE,
  FRIDAY,
  JOB_2402_ID,
  JOB_2415_ID,
  MARIA_ID,
  MODE_KEY,
  MONDAY,
  SUNDAY,
  TODAY,
  TUESDAY,
  WEEK_DATES,
  absencesOn,
  dayColumn,
  dayRow,
  dismissDayPicker,
  employeeNameOf,
  findWeekList,
  jobCardNumbers,
  jobNumberOf,
  jobNumbersOn,
  renderSchedulePage,
  rowJobCount,
  scheduleOf,
} from '../../test/schedulePage'
import { setupSchedulePageEnv } from '../../test/schedulePage'

/**
 * SchedulePage, schedule-search spec (task 10.5; design.md Decision 5): the header search, the job
 * and employee filters over the full schedule whatever the mode, the filter chip, and the filter in
 * the URL (set = push, clear = replace).
 *
 * Today is Wed Dec 2, 2026. Job 2402 = jobsId 102, job 2415 = jobsId 115; Daniel Smith = 208;
 * Maria Lopez = 206 (on 2402 Monday and 2415 Tuesday).
 */

setupSchedulePageEnv()

const DANIEL = employeeNameOf(DANIEL_ID)
const NEXT_WEEK_DATES = WEEK_DATES.map((date) => addDays(date, 7))
const dayName = (date: IsoDate) => formatWeekdayMonthDay(date)
/** Next week's Thursday to Saturday: unpublished in the fixture (schedule-publication spec). */
const UNPUBLISHED = new Set(FIXTURE_REFS.unpublishedDates(TODAY))

type User = ReturnType<typeof renderSchedulePage>['user']

function searchInput() {
  return screen.getByRole('combobox', { name: 'Search job or employee' })
}

function suggestions() {
  return screen.getByRole('listbox', { name: 'Suggestions' })
}

function group(name: 'Jobs' | 'Employees') {
  return within(suggestions()).getByRole('group', { name })
}

/** Types `query` and picks the suggestion whose name starts with `option`. */
async function searchAndSelect(user: User, query: string, option: RegExp) {
  await user.type(searchInput(), query)
  await user.click(within(suggestions()).getByRole('option', { name: option }))
}

function chip() {
  return screen.getByRole('button', { name: 'Clear filter' }).parentElement!
}

/** Count of `jobsId` entries on `date`, from the fixture. */
function countOfJob(jobsId: number, date: IsoDate): number {
  return FIXTURE.schedules.filter((schedule) => schedule.jobsId === jobsId && schedule.date === date).length
}

function expectRowsShowOnlyJob(list: HTMLElement, dates: IsoDate[], jobsId: number) {
  for (const date of dates) {
    const row = dayRow(list, dayName(date))
    if (UNPUBLISHED.has(date)) {
      // Job filter across a partially published week: the notice, never the job's entries.
      expect(row).toHaveAccessibleName(`${dayName(date)}: ${UNPUBLISHED_DAY_MESSAGE}`)
      expect(within(row).getByText(UNPUBLISHED_DAY_MESSAGE)).toBeInTheDocument()
      expect(within(row).queryByText(jobNumberOf(jobsId))).not.toBeInTheDocument()
      expect(within(row).queryByText('No jobs')).not.toBeInTheDocument()
      continue
    }
    const count = countOfJob(jobsId, date)
    expect(rowJobCount(row)).toBe(count)
    if (count === 0) expect(within(row).getByText('No jobs')).toBeInTheDocument()
    else expect(within(row).getByText(jobNumberOf(jobsId))).toBeInTheDocument()
    // Absences are hidden under a job filter.
    expect(row.getAttribute('aria-label')).not.toMatch(/absent/)
  }
}

describe('Unified search suggestions', () => {
  it('Searching by job number: "240" suggests jobs whose number contains "240" under "Jobs"', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await user.type(searchInput(), '240')

    const options = within(group('Jobs')).getAllByRole('option')
    const matching = FIXTURE.jobs.filter((job) => job.number.includes('240'))
    expect(options).toHaveLength(Math.min(5, matching.length))
    for (const option of options) expect(option).toHaveTextContent(/#\d*240\d*/)
    expect(within(suggestions()).queryByRole('group', { name: 'Employees' })).not.toBeInTheDocument()
  })

  it('Searching by name: "smith" suggests the "Smith Residence" job and the employee Daniel Smith', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await user.type(searchInput(), 'smith')
    expect(within(group('Jobs')).getByRole('option', { name: /Smith Residence/ })).toBeInTheDocument()
    expect(within(group('Employees')).getByRole('option', { name: new RegExp(`^${DANIEL}`) })).toBeInTheDocument()
  })

  it('No matches: text that matches nothing shows "No matches"', async () => {
    const { user } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await user.type(searchInput(), 'zzqx')
    expect(within(suggestions()).getByText('No matches')).toBeInTheDocument()
  })
})

describe('Filter by job', () => {
  it('Job filter applied: only 2402 entries are shown, absences are hidden, chip "Job 2402" (push)', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)

    expect(chip()).toHaveTextContent('Job 2402')
    expect(params().get('job')).toBe(String(JOB_2402_ID))
    expect(history.index).toBe(1)
    expectRowsShowOnlyJob(await findWeekList(), WEEK_DATES, JOB_2402_ID)
    expect(screen.queryByText(/\d+ off$/)).not.toBeInTheDocument()
  })

  it('Job filter applied (grid): only 2402 cards and no absence lists', async () => {
    const { user } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    await searchAndSelect(user, '2402', /#2402/)

    for (const date of WEEK_DATES) {
      const numbers = jobCardNumbers(dayColumn(dayName(date)))
      expect(numbers).toEqual(Array(countOfJob(JOB_2402_ID, date)).fill(jobNumberOf(JOB_2402_ID)))
    }
    expect(screen.queryByRole('list', { name: /^Absent/ })).not.toBeInTheDocument()
  })

  it('Job filter across weeks: the next week shows only that job, "No jobs", or the unpublished notice', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)
    await user.click(screen.getByRole('button', { name: 'Next week' }))

    expect(chip()).toHaveTextContent('Job 2402')
    expect(params().get('job')).toBe(String(JOB_2402_ID))
    expect(params().get('week')).toBe(NEXT_WEEK_DATES[0])
    const list = await findWeekList()
    await waitFor(() => expect(dayRow(list, dayName(NEXT_WEEK_DATES[0]!))).toBeInTheDocument())
    expectRowsShowOnlyJob(await findWeekList(), NEXT_WEEK_DATES, JOB_2402_ID)
  })
})

describe('Filter by employee', () => {
  it('Employee filter applied: each day shows only their jobs and absences, their name highlighted', async () => {
    const { user, params } = renderSchedulePage('/', { width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    await searchAndSelect(user, 'Daniel', new RegExp(`^${DANIEL}`))

    expect(chip()).toHaveTextContent(DANIEL)
    expect(params().get('employee')).toBe(String(DANIEL_ID))
    for (const date of WEEK_DATES) {
      const column = dayColumn(dayName(date))
      expect(jobCardNumbers(column).sort()).toEqual(jobNumbersOn(date, (crew) => crew.includes(DANIEL_ID)))
      const absences = absencesOn(date).filter((absence) => absence.employeesId === DANIEL_ID)
      for (const other of absencesOn(date).filter((absence) => absence.employeesId !== DANIEL_ID)) {
        expect(within(column).queryByText(employeeNameOf(other.employeesId))).not.toBeInTheDocument()
      }
      expect(within(column).queryAllByText(DANIEL).length).toBe(
        jobNumbersOn(date, (crew) => crew.includes(DANIEL_ID)).length + absences.length,
      )
    }
    // Highlighted in those crews (a color with no ARIA equivalent), but not "you" (nobody is chosen).
    const names = within(screen.getByRole('main')).getAllByText(DANIEL)
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(name.closest('.text-me-highlight')).not.toBeNull()
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
  })

  it('with Maria chosen, an employee filter for Daniel highlights Daniel without "(you)"', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    await searchAndSelect(user, 'Daniel', new RegExp(`^${DANIEL}`))

    const names = within(screen.getByRole('main')).getAllByText(DANIEL)
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(name.closest('.text-me-highlight')).not.toBeNull()
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    // Maria is not highlighted wherever she still appears (e.g. on a crew with Daniel).
    for (const name of screen.queryAllByText(employeeNameOf(MARIA_ID))) {
      expect(name.closest('.text-me-highlight')).toBeNull()
    }
  })
})

describe('Search filter takes precedence over My week', () => {
  it('Searching while in My week: job 2415 shows all its entries; clearing returns to My week', async () => {
    const monday2415 = scheduleOf(JOB_2415_ID, MONDAY)
    expect(monday2415.employeesIds).not.toContain(MARIA_ID)

    const { user, params } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    let list = await findWeekList()
    expect(dayRow(list, dayName(MONDAY))).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
    expect(within(dayRow(list, dayName(MONDAY))).getByText('2402')).toBeInTheDocument()

    await searchAndSelect(user, '2415', /#2415/)
    expect(chip()).toHaveTextContent('Job 2415')
    list = await findWeekList()
    expectRowsShowOnlyJob(list, WEEK_DATES, JOB_2415_ID)
    // The filter's empty days read "No jobs", not "Not scheduled".
    expect(within(dayRow(list, dayName(SUNDAY))).getByText('No jobs')).toBeInTheDocument()
    expect(within(list).queryByText('Not scheduled')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear filter' }))
    expect(params().get('job')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument()
    list = await findWeekList()
    expect(within(screen.getByRole('radiogroup', { name: 'Schedule mode' })).getByRole('radio', { name: 'My week' })).toHaveAttribute('aria-checked', 'true')
    expect(dayRow(list, dayName(MONDAY))).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
    expect(dayRow(list, dayName(TUESDAY))).toHaveAccessibleName(`${dayName(TUESDAY)}: 1 job`)
    expect(within(dayRow(list, dayName(FRIDAY))).getByText('Not scheduled')).toBeInTheDocument()
  })

  it('clearing a filter set in Everyone mode returns to Everyone', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone' })
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)
    await user.click(screen.getByRole('button', { name: 'Clear filter' }))
    const list = await findWeekList()
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
    expect(localStorage.getItem(MODE_KEY)).toBe('everyone')
  })
})

describe('Visible and clearable active filter', () => {
  it('Clearing the filter: the chip "Job 2402" clears in one action (replace) to the unfiltered schedule', async () => {
    const { user, params, history } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)
    expect(history.index).toBe(1)

    await user.click(screen.getByRole('button', { name: 'Clear filter' }))
    expect(screen.queryByText('Job 2402')).not.toBeInTheDocument()
    expect(params().get('job')).toBeNull()
    expect(history.index).toBe(1)
    const monday = dayRow(await findWeekList(), dayName(MONDAY))
    expect(monday).toHaveAccessibleName(
      `${dayName(MONDAY)}: ${jobNumbersOn(MONDAY).length} jobs, ${absencesOn(MONDAY).length} absent`,
    )
  })

  it('browser Back after selecting a filter removes it (the filter was pushed)', async () => {
    const { user, back, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)
    back()
    expect(params().get('job')).toBeNull()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument())
    expect(rowJobCount(dayRow(await findWeekList(), dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })

  it('selecting an employee replaces a job filter (one filter at a time)', async () => {
    const { user, params } = renderSchedulePage('/')
    await dismissDayPicker(user)
    await findWeekList()
    await searchAndSelect(user, '2402', /#2402/)
    await searchAndSelect(user, 'Daniel', new RegExp(`^${DANIEL}`))
    expect(params().get('job')).toBeNull()
    expect(params().get('employee')).toBe(String(DANIEL_ID))
    expect(screen.getAllByRole('button', { name: 'Clear filter' })).toHaveLength(1)
    expect(chip()).toHaveTextContent(DANIEL)
  })

  it('Filter restored from URL: an employee filter opens applied, with its chip', async () => {
    const { user } = renderSchedulePage(`/?employee=${DANIEL_ID}`)
    await dismissDayPicker(user)
    const list = await findWeekList()
    await waitFor(() => expect(chip()).toHaveTextContent(DANIEL))
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date, (crew) => crew.includes(DANIEL_ID)).length)
    }
  })

  it('Filter restored from URL: a job filter opens applied, with its chip', async () => {
    const { user } = renderSchedulePage(`/?job=${JOB_2402_ID}`)
    await dismissDayPicker(user)
    const list = await findWeekList()
    await waitFor(() => expect(chip()).toHaveTextContent('Job 2402'))
    expectRowsShowOnlyJob(list, WEEK_DATES, JOB_2402_ID)
  })

  it.each([
    ['a job missing from the catalog', '/?job=157', 'Job #157'],
    ['an employee missing from the catalog', '/?employee=33', 'Employee #33'],
  ])('labels %s with its ID ("%s")', async (_, url, label) => {
    const { user } = renderSchedulePage(url)
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(chip()).toHaveTextContent(label)
    expect(within(list).getAllByText('No jobs')).toHaveLength(7)
  })
})
