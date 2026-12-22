import { expect, test, type Page } from '@playwright/test'
import {
  addDays,
  formatWeekRange,
  formatWeekdayMonthDay,
  formatWeekdayShortMonthDay,
  todayIso,
  weekStartOf,
} from '../src/lib/dates'
import { createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy path of change quieter-start-and-day-nav, group 2 (tasks.md 2.7; schedule-browsing delta
 * "Phone day view": "One date on screen", "Moving between days", "Returning to the week overview"),
 * against the dev server in mock mode, on the mobile project only (the day navigator exists only
 * below 768px): open Monday, step to Tuesday from the header, return with "Week view".
 *
 * Dates and job counts are derived from today and the fixture, never hard-coded.
 */

const TODAY = todayIso()
const WEEK_START = weekStartOf(TODAY)
const MONDAY = addDays(WEEK_START, 1)
const TUESDAY = addDays(WEEK_START, 2)
const FIXTURE = createFixture({ today: TODAY })
const TUESDAY_JOB_COUNT = FIXTURE.schedules.filter((schedule) => schedule.date === TUESDAY).length

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

function dayRow(page: Page, date: string) {
  return page
    .getByRole('list', { name: 'Days of the week' })
    .getByRole('button', { name: new RegExp(`^${formatWeekdayMonthDay(date)}[,:]`) })
}

test.beforeAll(() => {
  expect(TUESDAY_JOB_COUNT).toBeGreaterThan(0)
})

test.describe('mobile', { tag: '@mobile' }, () => {
  test('open a day -> next day from the header -> "Week view" returns to the week', async ({ page }) => {
    await skipIdentity(page)
    await page.goto('/')
    // The day picker opens on load (change phone-start-day-picker): dismiss it for the week overview.
    await dismissDayPicker(page)

    const weekNav = page.getByRole('navigation', { name: 'Week navigation' })
    await expect(weekNav).toContainText(formatWeekRange(WEEK_START))

    // Open Monday: the header shows the day navigator in place of the week range and "Today".
    await dayRow(page, MONDAY).click()
    await expect(page.getByRole('region', { name: /^Monday/ })).toBeVisible()
    const dayNav = page.getByRole('banner').getByRole('navigation', { name: 'Day navigation' })
    await expect(dayNav).toBeVisible()
    await expect(dayNav.getByText(formatWeekdayShortMonthDay(MONDAY), { exact: true })).toBeVisible()
    await expect(dayNav.getByRole('button', { name: 'Back to week view', exact: true })).toHaveText('Week view')
    await expect(weekNav).toBeHidden()
    await expect(page.getByRole('button', { name: 'Today', exact: true })).toHaveCount(0)

    // Next day from the header: Tuesday, with its jobs; the label follows.
    await dayNav.getByRole('button', { name: 'Next day', exact: true }).click()
    const tuesday = page.getByRole('region', { name: /^Tuesday/ })
    await expect(tuesday).toBeVisible()
    await expect(dayNav.getByText(formatWeekdayShortMonthDay(TUESDAY), { exact: true })).toBeVisible()
    // The card buttons are named from their job number ("#2415 ..."); "Show comment" buttons are not cards.
    await expect(tuesday.getByRole('list', { name: 'Jobs' }).getByRole('button', { name: /^#/ })).toHaveCount(TUESDAY_JOB_COUNT)
    await expect(page).toHaveURL(new RegExp(`[?&]day=${TUESDAY}\\b`))

    // "Week view": back to the week overview with its range; focus lands on Tuesday's row.
    await dayNav.getByRole('button', { name: 'Back to week view', exact: true }).click()
    await expect(page.getByRole('list', { name: 'Days of the week' })).toBeVisible()
    await expect(weekNav).toContainText(formatWeekRange(WEEK_START))
    await expect(dayNav).toBeHidden()
    await expect(dayRow(page, TUESDAY)).toBeFocused()
    await expect(page).not.toHaveURL(/[?&]day=/)
  })
})
