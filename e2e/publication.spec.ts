import { expect, test, type Page } from '@playwright/test'
import { addDays, formatWeekRange, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { UNPUBLISHED_DAY_MESSAGE } from '../src/lib/schedule'
import { FIXTURE_REFS, createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy path of change brand-light-theme-published-days, group 3 (tasks.md 3.4; schedule-publication
 * spec "Unpublished day notice"), against the dev server in mock mode: go to next week; Thursday shows
 * "Schedule not published yet" and Monday still shows its jobs. The fixture leaves next week's Thursday
 * to Saturday unpublished; dates and job numbers are derived from today and the fixture, never hard-coded.
 */

const TODAY = todayIso()
const NEXT_WEEK_START = addDays(weekStartOf(TODAY), 7)
const NEXT_MONDAY = addDays(NEXT_WEEK_START, 1)
const NEXT_THURSDAY = FIXTURE_REFS.unpublishedDates(TODAY)[0]!
const FIXTURE = createFixture({ today: TODAY })
/** Job numbers scheduled on next Monday, from the fixture the dev server serves. */
const MONDAY_JOB_NUMBERS = FIXTURE.schedules
  .filter((schedule) => schedule.date === NEXT_MONDAY)
  .map((schedule) => FIXTURE.jobs.find((job) => job.jobsId === schedule.jobsId)?.number ?? `#${schedule.jobsId}`)

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

async function goToNextWeek(page: Page, isMobile: boolean) {
  await skipIdentity(page)
  await page.goto('/')
  // Phones open the day picker on load (change phone-start-day-picker): dismiss it for the week.
  if (isMobile) await dismissDayPicker(page)
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByRole('navigation', { name: 'Week navigation' })).toContainText(formatWeekRange(NEXT_WEEK_START))
}

test.beforeAll(() => {
  expect(MONDAY_JOB_NUMBERS.length).toBeGreaterThan(0)
})

test.describe('mobile', { tag: '@mobile' }, () => {
  test('next week: the Thursday row shows "Schedule not published yet"; Monday still shows its jobs', async ({ page }) => {
    await goToNextWeek(page, true)
    const list = page.getByRole('list', { name: 'Days of the week' })

    const thursday = list.getByRole('button', { name: new RegExp(`^${formatWeekdayMonthDay(NEXT_THURSDAY)}[,:]`) })
    await expect(thursday).toBeVisible()
    await expect(thursday).toContainText(UNPUBLISHED_DAY_MESSAGE)
    await expect(thursday).toHaveAccessibleName(`${formatWeekdayMonthDay(NEXT_THURSDAY)}: ${UNPUBLISHED_DAY_MESSAGE}`)

    const monday = list.getByRole('button', { name: new RegExp(`^${formatWeekdayMonthDay(NEXT_MONDAY)}[,:]`) })
    await expect(monday).toBeVisible()
    await expect(monday).not.toContainText(UNPUBLISHED_DAY_MESSAGE)
    for (const number of MONDAY_JOB_NUMBERS) await expect(monday).toContainText(number)
  })
})

test.describe('desktop', { tag: '@desktop' }, () => {
  test('next week: the Thursday column shows "Schedule not published yet"; Monday still shows its jobs', async ({ page }) => {
    await goToNextWeek(page, false)

    const thursday = page.getByRole('region', { name: formatWeekdayMonthDay(NEXT_THURSDAY) })
    await expect(thursday.getByText(UNPUBLISHED_DAY_MESSAGE)).toBeVisible()

    const monday = page.getByRole('region', { name: formatWeekdayMonthDay(NEXT_MONDAY) })
    await expect(monday.getByText(UNPUBLISHED_DAY_MESSAGE)).toHaveCount(0)
    for (const number of MONDAY_JOB_NUMBERS) {
      await expect(monday.getByRole('button').filter({ hasText: number.startsWith('#') ? number : `#${number}` })).toBeVisible()
    }
  })
})
