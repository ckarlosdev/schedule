import { expect, type Page } from '@playwright/test'

/**
 * On a phone, loading the app with no `day` and no `entry` in the URL opens the "Choose a day" modal
 * over the week overview (change phone-start-day-picker; schedule-browsing "Day picker on phones").
 * Flows that start at the week overview dismiss it first with its close button, which leaves the
 * week overview of the current week ("Dismissing the picker").
 */
export async function dismissDayPicker(page: Page): Promise<void> {
  const picker = page.getByRole('dialog', { name: 'Choose a day' })
  await expect(picker).toBeVisible()
  await picker.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(picker).toBeHidden()
}
