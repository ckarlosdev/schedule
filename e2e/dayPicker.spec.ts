import { expect, test, type Page } from '@playwright/test'
import {
  addDays,
  formatWeekRange,
  formatWeekdayMonthDay,
  formatWeekdayShortMonthDay,
  todayIso,
  weekStartOf,
} from '../src/lib/dates'

/**
 * Happy path of change phone-start-day-picker, group 2 (tasks.md 2.4; schedule-browsing "Day picker
 * on phones": "Opening the app on a phone" and "Choosing a day"), against the dev server in mock mode,
 * on the mobile project only (the picker exists only below 768px): load `/`, see "Choose a day" with
 * Yesterday / Today / Tomorrow, tap "Tomorrow", and see tomorrow's day view with its date in the header.
 *
 * Dates are derived from today, never hard-coded.
 */

const TODAY = todayIso()
const YESTERDAY = addDays(TODAY, -1)
const TOMORROW = addDays(TODAY, 1)

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

test.describe('mobile', { tag: '@mobile' }, () => {
  test('load / -> "Choose a day" with Yesterday / Today / Tomorrow -> tap "Tomorrow" -> tomorrow\'s day view', async ({ page }) => {
    await skipIdentity(page)
    await page.goto('/')

    // The modal opens over the week overview of the current week.
    const picker = page.getByRole('dialog', { name: 'Choose a day' })
    await expect(picker).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: 'Week navigation', includeHidden: true }),
    ).toContainText(formatWeekRange(weekStartOf(TODAY)))

    // Yesterday, Today and Tomorrow sit in the center, all in view; focus is on Today.
    const dates = picker.getByRole('list', { name: 'Dates' })
    const yesterday = dates.getByRole('button', { name: `Yesterday, ${formatWeekdayMonthDay(YESTERDAY)}`, exact: true })
    const today = dates.getByRole('button', { name: `Today, ${formatWeekdayMonthDay(TODAY)}`, exact: true })
    const tomorrow = dates.getByRole('button', { name: `Tomorrow, ${formatWeekdayMonthDay(TOMORROW)}`, exact: true })
    for (const tile of [yesterday, today, tomorrow]) {
      await expect(tile).toBeInViewport()
    }
    await expect(yesterday).toContainText('Yesterday')
    await expect(today).toContainText('Today')
    await expect(tomorrow).toContainText('Tomorrow')
    await expect(today).toBeFocused()

    // Tap "Tomorrow": the modal closes and tomorrow's day view shows, with its date in the header.
    await tomorrow.click()
    await expect(picker).toBeHidden()
    await expect(page.getByRole('region', { name: new RegExp(`^${formatWeekdayMonthDay(TOMORROW)}, \\d{4}\\b`) })).toBeVisible()
    const dayNav = page.getByRole('banner').getByRole('navigation', { name: 'Day navigation' })
    await expect(dayNav.getByText(formatWeekdayShortMonthDay(TOMORROW), { exact: true })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`[?&]day=${TOMORROW}\\b`))
  })
})
