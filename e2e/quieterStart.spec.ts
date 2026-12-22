import { expect, test, type Page } from '@playwright/test'
import { addDays, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { FIXTURE_REFS, createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy paths of change quieter-start-and-day-nav, group 1 (tasks.md 1.5; my-schedule spec "First
 * visit" and "Default mode after choosing an employee"), against the dev server in mock mode on both
 * projects, with nothing in `localStorage`:
 * - a first visit shows the week without a dialog, and the identity menu reads "Not set";
 * - choosing an employee from the identity pill keeps "Everyone" selected, with the full week.
 *
 * The week renders only once the employee catalog has data, which is when the old picker opened by
 * itself, so "week visible and no dialog" is a meaningful check. Dates and job numbers are derived
 * from today and the fixture, never hard-coded.
 */

const TODAY = todayIso()
const MONDAY = addDays(weekStartOf(TODAY), 1)
const MONDAY_NAME = formatWeekdayMonthDay(MONDAY)
const FIXTURE = createFixture({ today: TODAY })
const MARIA = FIXTURE.employees.find((employee) => employee.employeesId === FIXTURE_REFS.myScheduleEmployeeId)!
const MARIA_NAME = `${MARIA.firstName} ${MARIA.lastName}`
const MONDAY_JOB_COUNT = FIXTURE.schedules.filter((schedule) => schedule.date === MONDAY).length

test.beforeAll(() => {
  expect(MARIA.status).toBe('Active')
  expect(MONDAY_JOB_COUNT).toBeGreaterThan(1)
})

/** Waits for the current week with every Monday job: a phone row or a grid column. */
async function expectFullMonday(page: Page, isMobile: boolean) {
  if (isMobile) {
    const monday = page
      .getByRole('list', { name: 'Days of the week' })
      .getByRole('button', { name: new RegExp(`^${MONDAY_NAME}[,:]`) })
    await expect(monday).toHaveAccessibleName(new RegExp(`: ${MONDAY_JOB_COUNT} jobs\\b`))
    return
  }
  const monday = page.getByRole('region', { name: MONDAY_NAME })
  await expect(monday.getByRole('button').filter({ hasText: '#' })).toHaveCount(MONDAY_JOB_COUNT)
}

test('first visit: the week shows without a dialog and the identity menu reads "Not set"', async ({ page, isMobile }) => {
  await page.goto('/')
  if (isMobile) {
    // Phones open the day picker on load (change phone-start-day-picker), never "Who are you?".
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(page.getByRole('dialog', { name: 'Who are you?' })).toHaveCount(0)
    await dismissDayPicker(page)
  }

  await expectFullMonday(page, isMobile)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Identity: Not set' })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Schedule mode' })).toHaveCount(0)
})

test('choosing an employee from the identity pill keeps "Everyone" selected', async ({ page, isMobile }) => {
  await page.goto('/')
  if (isMobile) await dismissDayPicker(page)
  await expectFullMonday(page, isMobile)

  await page.getByRole('button', { name: 'Identity: Not set' }).click()
  await page.getByRole('button', { name: 'Change' }).click()
  const picker = page.getByRole('dialog', { name: 'Who are you?' })
  await expect(picker).toBeVisible()
  await picker.getByRole('combobox', { name: 'Search your name' }).fill(MARIA.firstName)
  await picker.getByRole('option', { name: new RegExp(`^${MARIA_NAME}`) }).click()
  await expect(picker).toBeHidden()

  await expect(page.getByRole('button', { name: `Identity: ${MARIA_NAME}` })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: 'My week' })).toHaveAttribute('aria-checked', 'false')
  await expectFullMonday(page, isMobile)
})
