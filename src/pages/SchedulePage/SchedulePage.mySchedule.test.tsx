import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '../../api/queries'
import { config } from '../../config'
import { formatWeekdayMonthDay, type IsoDate } from '../../lib/dates'
import { createGate } from '../../test/weekDataServer'
import {
  DANIEL_ID,
  DESKTOP_WIDTH,
  FIXTURE,
  FRIDAY,
  JOB_2402_ID,
  LEGACY_MODE_KEY,
  JOB_2415_ID,
  MARIA_ID,
  MONDAY,
  RICK_ID,
  SUNDAY,
  THURSDAY,
  TUESDAY,
  WEEK_DATES,
  absencesOn,
  dayColumn,
  dayRow,
  dismissDayPicker,
  employeeNameOf,
  findWeekList,
  jobCard,
  jobCardNumbers,
  jobNameOf,
  jobNumberOf,
  jobNumbersOn,
  renderSchedulePage,
  rowJobCount,
  scheduleOf,
  setupSchedulePageEnv,
  storedIdentity,
  storedMode,
} from '../../test/schedulePage'

/**
 * SchedulePage, my-schedule spec (task 10.4; change quieter-start-and-day-nav task 1.5, design.md
 * Decisions 1, 2 and 6): no picker on load, the "Who are you?" picker only from the identity menu,
 * the remembered identity and mode (`sq.identity`, `sq.mode.v2`), "Everyone" as the default mode,
 * "My week" with "Not scheduled" and absences, the mode switch, and the chosen employee's highlight.
 * The legacy `sq.mode` reset on load is in SchedulePage.legacyMode.test.tsx.
 *
 * Fixture (today Wed Dec 2, 2026): Maria Lopez (206) is on job 2402 on Monday and 2415 on Tuesday,
 * has an "Off" absence ("Doctor appointment") on Thursday, and nothing else this week. Rick Mason
 * (229) is terminated.
 */

setupSchedulePageEnv()

const EMPLOYEES_URL = `${config.gatewayUrl}/api/v1/employee`
const MARIA = employeeNameOf(MARIA_ID)
const DANIEL = employeeNameOf(DANIEL_ID)
const dayName = (date: IsoDate) => formatWeekdayMonthDay(date)

/** Job numbers of `employeeId` on `date`, from the fixture. */
function jobsOf(employeeId: number, date: IsoDate): string[] {
  return jobNumbersOn(date, (crew) => crew.includes(employeeId))
}

function picker() {
  return screen.getByRole('dialog', { name: 'Who are you?' })
}

function pickerOptions() {
  return within(within(picker()).getByRole('listbox', { name: 'Employees' })).queryAllByRole('option')
}

function pickerOption(name: string) {
  return within(picker()).getByRole('option', { name: new RegExp(`^${name}`) })
}

function modeRadio(name: 'My week' | 'Everyone') {
  return within(screen.getByRole('radiogroup', { name: 'Schedule mode' })).getByRole('radio', { name })
}

async function openIdentityMenu(user: ReturnType<typeof renderSchedulePage>['user'], name: string) {
  await user.click(screen.getByRole('button', { name: `Identity: ${name}` }))
}

describe('fixture preconditions', () => {
  it('Maria: 2402 on Monday, 2415 on Tuesday, "Off" on Thursday, nothing else this week', () => {
    for (const date of WEEK_DATES) {
      const expected = date === MONDAY ? ['2402'] : date === TUESDAY ? ['2415'] : []
      expect(jobsOf(MARIA_ID, date)).toEqual(expected)
    }
    const mariaAbsences = FIXTURE.absences.filter((absence) => absence.employeesId === MARIA_ID && WEEK_DATES.includes(absence.date))
    expect(mariaAbsences.map((absence) => [absence.date, absence.absenceType, absence.absenceComment])).toEqual([
      [THURSDAY, 'Off', 'Doctor appointment'],
    ])
    expect(FIXTURE.employees.find((employee) => employee.employeesId === RICK_ID)?.status).toBe('Terminated')
  })
})

describe('Identify the user from the identity menu', () => {
  it('First visit: no picker, the full schedule ("Everyone") and the identity menu reads "Not set"', async () => {
    const gate = createGate()
    const { user, client } = renderSchedulePage('/', {
      identity: null,
      handlers: [
        http.get(EMPLOYEES_URL, async () => {
          await gate.promise
          return HttpResponse.json(FIXTURE.employees)
        }),
      ],
    })
    await dismissDayPicker(user)
    await screen.findByRole('status', { name: 'Loading schedule' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Still no picker once the employee catalog has data (it used to open by itself then).
    gate.open()
    const list = await findWeekList()
    await waitFor(() => expect(client.getQueryState(queryKeys.employees())?.status).toBe('success'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date).length)
    }
    expect(dayRow(list, dayName(MONDAY))).toHaveAccessibleName(
      `${dayName(MONDAY)}: ${jobNumbersOn(MONDAY).length} jobs, ${absencesOn(MONDAY).length} absent`,
    )
    // Nothing is written on a first visit.
    expect(storedIdentity()).toBeNull()
    expect(storedMode()).toBeNull()
  })

  it('First visit (grid): no picker, every job of the week and "Not set"', async () => {
    const { client } = renderSchedulePage('/', { identity: null, width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    await waitFor(() => expect(client.getQueryState(queryKeys.employees())?.status).toBe('success'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    expect(jobCardNumbers(dayColumn(dayName(MONDAY))).sort()).toEqual(jobNumbersOn(MONDAY))
  })

  it('Opening the picker from the identity menu: "Change" shows "Who are you?" listing only Active employees', async () => {
    const { user } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))

    const dialog = await screen.findByRole('dialog', { name: 'Who are you?' })
    expect(dialog).toHaveAccessibleDescription("We'll show your week first. Saved on this device.")
    const active = FIXTURE.employees.filter((employee) => employee.status === 'Active')
    expect(active.length).toBeLessThan(FIXTURE.employees.length)
    await waitFor(() => expect(pickerOptions()).toHaveLength(active.length))
    expect(within(dialog).queryByRole('option', { name: /^Rick Mason/ })).not.toBeInTheDocument()
    expect(pickerOption(MARIA)).toBeInTheDocument()
  })

  it('Searching the picker: "mar" lists only Active employees whose first or last name contains it', async () => {
    const { user } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.type(within(picker()).getByRole('combobox', { name: 'Search your name' }), 'mar')

    const expected = FIXTURE.employees
      .filter((employee) => employee.status === 'Active')
      .filter((employee) => `${employee.firstName}\n${employee.lastName}`.toLowerCase().includes('mar'))
      .map((employee) => `${employee.firstName} ${employee.lastName}`)
    expect(expected.length).toBeGreaterThan(1)
    await waitFor(() => expect(pickerOptions()).toHaveLength(expected.length))
    for (const name of expected) expect(pickerOption(name)).toBeInTheDocument()
    // Mark Delgado matches "mar" but is terminated.
    expect(within(picker()).queryByRole('option', { name: /^Mark Delgado/ })).not.toBeInTheDocument()
  })

  it('Continuing without choosing: the picker closes, Everyone stays on screen and the menu still reads "Not set"', async () => {
    const { user, unmount } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.click(within(picker()).getByRole('button', { name: 'Continue without choosing' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toEqual({ skipped: true })
    const list = await findWeekList()
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
    expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()

    // The next visit still opens without a picker.
    unmount()
    const later = renderSchedulePage('/', { identity: null })
    await later.dismissDayPicker()
    await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
  })

  it.each([
    ['Escape', 'escape'],
    ['the close button', 'close'],
  ] as const)('dismissing the picker with %s only closes it: nothing is stored and the menu reads "Not set"', async (_, how) => {
    const { user } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    if (how === 'escape') await user.keyboard('{Escape}')
    else await user.click(within(picker()).getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toBeNull()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    const list = await findWeekList()
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })
})

describe('Remember the chosen employee', () => {
  it('choosing an employee from the identity menu stores it without writing a mode', async () => {
    const { user } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.click(pickerOption(MARIA))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toEqual({ employeeId: MARIA_ID })
    expect(storedMode()).toBeNull()
    expect(localStorage.getItem(LEGACY_MODE_KEY)).toBeNull()
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
  })

  it('Returning visit: no picker, the identity menu shows the employee and the last used mode ("My week") applies', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    const monday = dayRow(list, dayName(MONDAY))
    expect(monday).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
    expect(within(monday).getByText('2402')).toBeInTheDocument()
  })

  it('Returning visit: no picker, and the last used mode ("Everyone") applies', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })

  it('Changing the employee: in My week, "Change" -> pick another -> My week shows their schedule', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, MARIA)
    await user.click(screen.getByRole('button', { name: 'Change' }))

    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.type(within(picker()).getByRole('combobox', { name: 'Search your name' }), 'Daniel')
    await user.click(pickerOption(DANIEL))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toEqual({ employeeId: DANIEL_ID })
    expect(storedMode()).toBe('mine')
    expect(screen.getByRole('button', { name: `Identity: ${DANIEL}` })).toBeInTheDocument()
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    const list = await findWeekList()
    for (const date of WEEK_DATES) {
      const row = dayRow(list, dayName(date))
      const numbers = jobsOf(DANIEL_ID, date)
      expect(rowJobCount(row)).toBe(numbers.length)
      for (const number of numbers) expect(within(row).getByText(number)).toBeInTheDocument()
    }
  })

  it('changing the employee in Everyone does not change the mode', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone' })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, MARIA)
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.type(within(picker()).getByRole('combobox', { name: 'Search your name' }), 'Daniel')
    await user.click(pickerOption(DANIEL))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toEqual({ employeeId: DANIEL_ID })
    expect(storedMode()).toBe('everyone')
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(rowJobCount(dayRow(await findWeekList(), dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })

  it('dismissing the picker opened from "Change" keeps the current identity', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, MARIA)
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(storedIdentity()).toEqual({ employeeId: MARIA_ID })
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
  })

  it('Identity menu "Clear": Everyone, "Not set", no picker and no mode switch', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID })
    await dismissDayPicker(user)
    await findWeekList()
    await openIdentityMenu(user, MARIA)
    await user.click(screen.getByRole('button', { name: 'Clear' }))

    expect(storedIdentity()).toEqual({ skipped: true })
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const list = await findWeekList()
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
    // No "Clear" without a chosen employee.
    await openIdentityMenu(user, 'Not set')
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  })

  it.each([
    ['not "Active" (Rick Mason, terminated)', RICK_ID],
    ['no longer in the catalog', 99999],
  ])('Remembered employee no longer active: %s -> forgotten without a picker, Everyone and "Not set"', async (_, id) => {
    const { user } = renderSchedulePage('/', { identity: id, mode: 'mine' })
    await dismissDayPicker(user)
    // The key is removed once the catalog has data, which is when the picker used to reopen.
    await waitFor(() => expect(localStorage.getItem('sq.identity')).toBeNull())
    const list = await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date).length)
    }
  })
})

describe('My week mode', () => {
  it('Employee assigned on Monday and Tuesday: My week shows only 2402 on Monday and 2415 on Tuesday', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(jobNumbersOn(MONDAY).length).toBeGreaterThan(1)

    const monday = dayRow(list, dayName(MONDAY))
    expect(monday).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
    expect(within(monday).getByText(jobNumberOf(JOB_2402_ID))).toBeInTheDocument()
    const tuesday = dayRow(list, dayName(TUESDAY))
    expect(tuesday).toHaveAccessibleName(`${dayName(TUESDAY)}: 1 job`)
    expect(within(tuesday).getByText(jobNumberOf(JOB_2415_ID))).toBeInTheDocument()
  })

  it('Employee absent on a day: the Thursday row shows the absence and no "Not scheduled"', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    const thursday = dayRow(await findWeekList(), dayName(THURSDAY))
    expect(thursday).toHaveAccessibleName(`${dayName(THURSDAY)}: 1 absent`)
    expect(within(thursday).getByText('1 off')).toBeInTheDocument()
    expect(within(thursday).queryByText('Not scheduled')).not.toBeInTheDocument()
  })

  it('Employee absent on a day: the Thursday day view shows the absence type and comment, no "Not scheduled"', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), dayName(THURSDAY)))
    const agenda = screen.getByRole('region', { name: /Thursday/ })
    const absences = within(agenda).getByRole('list', { name: 'Absent (1)' })
    expect(within(absences).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    expect(within(absences).getByText('Off')).toBeInTheDocument()
    expect(within(absences).getByText('Doctor appointment')).toBeInTheDocument()
    expect(within(agenda).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(within(agenda).queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
  })

  it('Unscheduled day: Friday shows "Not scheduled" (phone row and day view)', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    const friday = dayRow(list, dayName(FRIDAY))
    expect(friday).toHaveAccessibleName(`${dayName(FRIDAY)}: Not scheduled`)
    expect(within(friday).getByText('Not scheduled')).toBeInTheDocument()
    expect(within(list).queryByText('No jobs')).not.toBeInTheDocument()

    await user.click(friday)
    expect(within(screen.getByRole('region', { name: /Friday/ })).getByText('Not scheduled')).toBeInTheDocument()
  })

  it('My week on the grid: Thursday shows the absence without "Not scheduled"; Friday shows "Not scheduled"', async () => {
    renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine', width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    expect(jobCardNumbers(dayColumn(dayName(MONDAY)))).toEqual([jobNumberOf(JOB_2402_ID)])
    expect(jobCardNumbers(dayColumn(dayName(TUESDAY)))).toEqual([jobNumberOf(JOB_2415_ID)])

    const thursday = dayColumn(dayName(THURSDAY))
    expect(within(thursday).getByText('Doctor appointment')).toBeInTheDocument()
    expect(within(thursday).queryByText('Not scheduled')).not.toBeInTheDocument()
    expect(within(dayColumn(dayName(FRIDAY))).getByText('Not scheduled')).toBeInTheDocument()
    expect(within(dayColumn(dayName(SUNDAY))).getByText('Not scheduled')).toBeInTheDocument()
  })
})

describe('Switch between My week and Everyone', () => {
  it('Default mode after choosing an employee: the switch shows "Everyone", the full schedule stays (phone)', async () => {
    const { user } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)
    const before = await findWeekList()
    expect(rowJobCount(dayRow(before, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.click(pickerOption(MARIA))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'false')
    expect(storedMode()).toBeNull()
    const list = await findWeekList()
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date).length)
    }
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
  })

  it('Default mode after choosing an employee (grid): "Everyone" selected, every job shown, the employee marked "(you)"', async () => {
    const { user } = renderSchedulePage('/', { identity: null, width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    await openIdentityMenu(user, 'Not set')
    await user.click(screen.getByRole('button', { name: 'Change' }))
    await screen.findByRole('dialog', { name: 'Who are you?' })
    await user.click(pickerOption(MARIA))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    for (const date of WEEK_DATES) {
      expect(jobCardNumbers(dayColumn(dayName(date))).sort()).toEqual(jobNumbersOn(date))
    }
    // Maria's name is highlighted wherever she appears: crews on Monday and Tuesday, the absence on Thursday.
    expect(within(dayColumn(dayName(MONDAY))).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    expect(within(dayColumn(dayName(TUESDAY))).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    expect(within(dayColumn(dayName(THURSDAY))).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    expect(screen.getAllByText(/\(you\)/)).toHaveLength(3)
  })

  it('Switching to My week, then to Everyone: each shows its schedule and the mode is stored as sq.mode.v2', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID })
    await dismissDayPicker(user)
    let list = await findWeekList()
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)

    // Switching to My week: only the chosen employee's jobs and absences.
    await user.click(modeRadio('My week'))
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    expect(storedMode()).toBe('mine')
    list = await findWeekList()
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobsOf(MARIA_ID, date).length)
    }
    expect(dayRow(list, dayName(THURSDAY))).toHaveAccessibleName(`${dayName(THURSDAY)}: 1 absent`)

    // Switching to Everyone: all jobs and all absences.
    await user.click(modeRadio('Everyone'))
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(storedMode()).toBe('everyone')
    const monday = dayRow(await findWeekList(), dayName(MONDAY))
    expect(monday).toHaveAccessibleName(
      `${dayName(MONDAY)}: ${jobNumbersOn(MONDAY).length} jobs, ${absencesOn(MONDAY).length} absent`,
    )
    expect(within(dayRow(await findWeekList(), dayName(SUNDAY))).getByText('No jobs')).toBeInTheDocument()
    expect(localStorage.getItem(LEGACY_MODE_KEY)).toBeNull()
  })

  it('Mode remembered: sq.mode.v2 = "mine" -> the application opens in "My week"', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'false')
    expect(dayRow(list, dayName(MONDAY))).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
    expect(within(dayRow(list, dayName(FRIDAY))).getByText('Not scheduled')).toBeInTheDocument()
  })

  it('Mode remembered: after selecting "My week", reopening the application opens in "My week"', async () => {
    const { user, unmount } = renderSchedulePage('/', { identity: MARIA_ID })
    await dismissDayPicker(user)
    await findWeekList()
    await user.click(modeRadio('My week'))
    unmount()

    const later = renderSchedulePage('/', { identity: null })
    await later.dismissDayPicker()
    const list = await findWeekList()
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(1)
  })

  it('Mode remembered: last used "Everyone" -> the application opens in "Everyone"', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'false')
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })

  it('a "mine" left under the legacy key sq.mode after startup is not read', async () => {
    localStorage.setItem(LEGACY_MODE_KEY, 'mine')
    const { user } = renderSchedulePage('/', { identity: MARIA_ID })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })

  it('the switch is not offered without a chosen employee', async () => {
    const { user } = renderSchedulePage('/', { identity: 'skipped', mode: 'mine' })
    await dismissDayPicker(user)
    const list = await findWeekList()
    expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
    // A stored "mine" without an employee is still Everyone.
    expect(rowJobCount(dayRow(list, dayName(MONDAY)))).toBe(jobNumbersOn(MONDAY).length)
  })
})

describe('Highlight the chosen employee', () => {
  const MONDAY_2402 = scheduleOf(JOB_2402_ID, MONDAY)
  const PANEL_2402 = `#${jobNumberOf(JOB_2402_ID)} ${jobNameOf(JOB_2402_ID)}`

  it('Highlight in Everyone mode: the chosen employee is marked "(you)" in the job detail crew', async () => {
    const { user } = renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone' })
    await dismissDayPicker(user)
    await user.click(dayRow(await findWeekList(), dayName(MONDAY)))
    await user.click(jobCard(screen.getByRole('region', { name: /Monday/ }), jobNumberOf(JOB_2402_ID)))

    const crew = within(await screen.findByRole('dialog', { name: PANEL_2402 })).getByRole('list', { name: 'Crew' })
    expect(within(crew).getAllByRole('listitem')).toHaveLength(MONDAY_2402.employeesIds.length)
    expect(within(crew).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    expect(within(crew).getAllByText(/\(you\)/)).toHaveLength(1)
  })

  it('Highlight in Everyone mode on the grid: "(you)" only on the chosen employee, in crews', async () => {
    renderSchedulePage('/', { identity: MARIA_ID, mode: 'everyone', width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    const monday = dayColumn(dayName(MONDAY))
    expect(within(monday).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
    // Monday (2402) and Tuesday (2415): the only two places Maria appears in crews this week.
    expect(screen.getAllByText(/\(you\)/)).toHaveLength(3)
    expect(within(dayColumn(dayName(THURSDAY))).getByText(MARIA)).toHaveTextContent(`${MARIA} (you)`)
  })

  it('without a chosen employee nothing is marked "(you)"', async () => {
    renderSchedulePage('/', { identity: 'skipped', width: DESKTOP_WIDTH })
    await screen.findByRole('region', { name: dayName(MONDAY) })
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
  })
})
