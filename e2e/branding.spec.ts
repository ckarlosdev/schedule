import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addDays, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { FIXTURE_REFS } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy paths of change brand-light-theme-published-days, group 1 (tasks.md 1.6; app-branding spec),
 * against the dev server in mock mode on both projects:
 * - "Company logo in the header": the header logo is visible;
 * - "Readable text contrast" / "Accessibility check": an axe scan of the week view and of an open job
 *   detail reports no `color-contrast` violations.
 *
 * Maria Lopez (FIXTURE_REFS.myScheduleEmployeeId) is the chosen employee and the mode is "Everyone",
 * so the week shows every job plus her highlights. The fixture scripts her on job 2402 on Monday of the
 * current week; day names are derived from today, never hard-coded.
 */

const WEEK_START = weekStartOf(todayIso())
const MONDAY = formatWeekdayMonthDay(addDays(WEEK_START, 1))
const LOGO_ASPECT = 767 / 251

/** Chooses Maria Lopez in "Everyone" mode (`sq.mode.v2`), so the mode switch and her highlights show. */
async function chooseMariaInEveryone(page: Page) {
  await page.addInitScript((employeeId) => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ employeeId }))
    window.localStorage.setItem('sq.mode.v2', 'everyone')
  }, FIXTURE_REFS.myScheduleEmployeeId)
}

/** The Monday of the current week, with its job 2402 loaded: a row on phones, a column on desktop. */
async function waitForWeek(page: Page, isMobile: boolean) {
  await expect(page.getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true')
  if (isMobile) {
    const monday = page
      .getByRole('list', { name: 'Days of the week' })
      .getByRole('button', { name: new RegExp(`^${MONDAY}[,:]`) })
    await expect(monday).toContainText('2402')
    return monday
  }
  const monday = page.getByRole('region', { name: MONDAY })
  await expect(monday.getByRole('button').filter({ hasText: '#2402' })).toBeVisible()
  return monday
}

/**
 * Waits until no finite CSS animation or transition is running (sheet slide-in, scrim fade). Infinite
 * ones never end and are skipped: the comment icon's halo pulses for as long as the card is shown
 * (change day-view-all-names-and-comments, design.md Decision 7).
 */
async function waitForAnimations(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).length,
      ),
    )
    .toBe(0)
}

/**
 * Runs only the `color-contrast` rule and returns its violations in a readable form. It also checks
 * that the rule measured some text, so an empty result cannot come from a scan of an empty page.
 */
async function contrastViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
  const measured = results.passes.find((pass) => pass.id === 'color-contrast')?.nodes.length ?? 0
  expect(measured, 'text nodes that passed color-contrast').toBeGreaterThan(0)
  return results.violations
    .filter((violation) => violation.id === 'color-contrast')
    .flatMap((violation) =>
      violation.nodes.map((node) => ({ target: node.target.join(' '), summary: node.failureSummary })),
    )
}

test.describe('app branding', () => {
  test.beforeEach(async ({ page }) => {
    await chooseMariaInEveryone(page)
  })

  test('Company logo in the header: the HM Brandt Demolition logo is visible and undistorted', async ({ page, isMobile }) => {
    await page.goto('/')
    // Phones open the day picker on load (change phone-start-day-picker); the header is behind it.
    if (isMobile) await dismissDayPicker(page)

    const banner = page.getByRole('banner')
    const logo = banner.getByRole('img', { name: 'HM Brandt Demolition' })
    await expect(logo).toBeVisible()
    await expect(banner.getByRole('heading', { level: 1 })).toHaveAccessibleName('HM Brandt Demolition Schedule')
    await expect(banner.getByRole('button', { name: 'Identity: Maria Lopez' })).toBeVisible()

    // The image actually loaded, is fully inside the viewport and keeps its aspect ratio.
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
    const viewport = page.viewportSize()
    if (!viewport) throw new Error('No viewport')
    const box = await logo.boundingBox()
    if (!box) throw new Error('The logo has no bounding box')
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
    expect(box.width / box.height).toBeCloseTo(LOGO_ASPECT, 1)
  })

  test('Accessibility check: the week view has no color-contrast violations', async ({ page, isMobile }) => {
    await page.goto('/')
    if (isMobile) await dismissDayPicker(page)
    await waitForWeek(page, isMobile)
    await waitForAnimations(page)

    expect(await contrastViolations(page)).toEqual([])
  })

  test('Accessibility check: an open job detail has no color-contrast violations', async ({ page, isMobile }) => {
    await page.goto('/')
    if (isMobile) await dismissDayPicker(page)
    const monday = await waitForWeek(page, isMobile)

    if (isMobile) {
      // Phone: open the day, then the job, which opens the bottom sheet.
      await monday.click()
      const agenda = page.getByRole('region', { name: /^Monday/ })
      await expect(agenda).toBeVisible()
      await agenda.getByRole('button').filter({ hasText: '#2402' }).click()
    } else {
      // Desktop: click the job in the grid, which opens the side panel.
      await monday.getByRole('button').filter({ hasText: '#2402' }).click()
    }

    const detail = page.getByRole('dialog', { name: /^#2402 / })
    await expect(detail).toBeVisible()
    await expect(detail.getByRole('list', { name: 'Crew' }).getByRole('listitem').filter({ hasText: 'Maria Lopez' })).toBeVisible()
    await waitForAnimations(page)

    expect(await contrastViolations(page)).toEqual([])
  })
})
