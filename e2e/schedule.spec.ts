import { expect, test, type Page } from '@playwright/test'
import { addDays, formatWeekRange, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy paths of groups 10 and 11 (tasks.md 10.6 and 11.4), against the dev server in mock mode (MSW fixture,
 * relative to today; design.md Decision 12). The fixture scripts Maria Lopez on job 2402 on Monday
 * and job 2415 on Tuesday of the current week; day names are derived from today, never hard-coded.
 *
 * Projects are split by tag (playwright.config.ts): `@mobile` runs only on the mobile project,
 * `@desktop` only on the desktop project, and untagged tests run on both.
 */

const WEEK_START = weekStartOf(todayIso())
const MONDAY = formatWeekdayMonthDay(addDays(WEEK_START, 1))
const TUESDAY = formatWeekdayMonthDay(addDays(WEEK_START, 2))

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

function dayRow(page: Page, dayName: string) {
  return page
    .getByRole('list', { name: 'Days of the week' })
    .getByRole('button', { name: new RegExp(`^${dayName}[,:]`) })
}

test.describe('mobile', { tag: '@mobile' }, () => {
  test('pick an employee from the identity menu -> My week -> open a day -> open a job -> crew -> Back closes it', async ({ page }) => {
    await page.goto('/')
    // The day picker opens on load (change phone-start-day-picker): dismiss it for the week overview.
    await dismissDayPicker(page)

    // No identity picker on load (change quieter-start-and-day-nav): it opens from the identity menu.
    await expect(page.getByRole('list', { name: 'Days of the week' })).toBeVisible()
    await page.getByRole('button', { name: 'Identity: Not set' }).click()
    await page.getByRole('button', { name: 'Change' }).click()
    const picker = page.getByRole('dialog', { name: 'Who are you?' })
    await expect(picker).toBeVisible()
    await picker.getByRole('combobox', { name: 'Search your name' }).fill('Maria')
    await picker.getByRole('option', { name: /^Maria Lopez/ }).click()
    await expect(picker).toBeHidden()

    // Choosing keeps "Everyone"; selecting "My week" shows Maria's jobs: 2402 on Monday, 2415 on Tuesday.
    await expect(page.getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('radio', { name: 'My week' }).click()
    await expect(page.getByRole('radio', { name: 'My week' })).toHaveAttribute('aria-checked', 'true')
    const monday = dayRow(page, MONDAY)
    await expect(monday).toHaveAccessibleName(new RegExp(`: 1 job$`))
    await expect(monday).toContainText('2402')
    await expect(dayRow(page, TUESDAY)).toContainText('2415')

    // Open the day, then the job.
    await monday.click()
    const agenda = page.getByRole('region', { name: /^Monday/ })
    await expect(agenda).toBeVisible()
    await agenda.getByRole('button').filter({ hasText: '#2402' }).click()

    const sheet = page.getByRole('dialog', { name: /^#2402 / })
    await expect(sheet).toBeVisible()
    const crew = sheet.getByRole('list', { name: 'Crew' })
    await expect(crew).toBeVisible()
    await expect(crew.getByRole('listitem').filter({ hasText: 'Maria Lopez' })).toBeVisible()

    // Back closes the detail and leaves the day view.
    await page.goBack()
    await expect(sheet).toBeHidden()
    await expect(agenda).toBeVisible()
  })
})

test.describe('desktop', { tag: '@desktop' }, () => {
  test('the grid shows 7 days -> click a job -> the side panel opens -> Escape closes it', async ({ page }) => {
    await skipIdentity(page)
    await page.goto('/')

    const columns = page.getByRole('main').getByRole('region')
    await expect(columns).toHaveCount(7)
    await expect(columns.first()).toHaveAccessibleName(formatWeekdayMonthDay(WEEK_START))

    const monday = page.getByRole('region', { name: MONDAY })
    await monday.getByRole('button').filter({ hasText: '#2402' }).click()

    const panel = page.getByRole('dialog', { name: /^#2402 / })
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('list', { name: 'Crew' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(columns).toHaveCount(7)
  })
})

test.describe('search', () => {
  test('search a job number -> select it -> the filter chip shows -> clear it', async ({ page, isMobile }) => {
    await skipIdentity(page)
    await page.goto('/')
    if (isMobile) await dismissDayPicker(page)

    await page.getByRole('combobox', { name: 'Search job or employee' }).fill('2402')
    await page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option', { name: /#2402/ }).click()

    const clear = page.getByRole('button', { name: 'Clear filter' })
    await expect(clear).toBeVisible()
    await expect(page.getByText('Job 2402', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/[?&]job=102\b/)

    await clear.click()
    await expect(clear).toBeHidden()
    await expect(page.getByText('Job 2402', { exact: true })).toBeHidden()
    await expect(page).not.toHaveURL(/[?&]job=/)
  })
})

/*
 * Deep link (tasks.md 11.4; schedule-browsing "Sharing a job link"). Mock mode serves the default
 * fixture relative to today, so the entry is derived from the same fixture: the first job of next
 * week's Monday that is in the job catalog. Next week is not the week the app opens on by default,
 * so the range label proves the `week` parameter was applied.
 */
const FIXTURE = createFixture({ today: todayIso() })
const DEEP_LINK_WEEK = addDays(WEEK_START, 7)
const DEEP_LINK_ENTRY = (() => {
  const monday = addDays(DEEP_LINK_WEEK, 1)
  for (const schedule of FIXTURE.schedules) {
    const job = FIXTURE.jobs.find((candidate) => candidate.jobsId === schedule.jobsId)
    if (schedule.date === monday && job) {
      return { id: schedule.jobSchedulesId, number: job.number, name: job.name }
    }
  }
  throw new Error(`The fixture has no catalog job on ${monday}`)
})()
const DEEP_LINK_URL = `/?week=${DEEP_LINK_WEEK}&entry=${DEEP_LINK_ENTRY.id}`

test.describe('deep link', () => {
  test('opening /?week=<week>&entry=<id> shows that week with the job detail open', async ({ page, isMobile }) => {
    await skipIdentity(page)
    await page.goto(DEEP_LINK_URL)

    const detail = page.getByRole('dialog', { name: `#${DEEP_LINK_ENTRY.number} ${DEEP_LINK_ENTRY.name}` })
    await expect(detail).toBeVisible()
    await expect(detail.getByRole('heading', { name: DEEP_LINK_ENTRY.name, exact: true })).toBeVisible()
    await expect(detail).toContainText(`#${DEEP_LINK_ENTRY.number}`)
    await expect(detail.getByRole('list', { name: 'Crew' })).toBeVisible()

    // The modal detail hides the rest of the page from assistive tech, hence includeHidden.
    const weekNav = page.getByRole('navigation', { name: 'Week navigation', includeHidden: true })
    await expect(weekNav).toContainText(formatWeekRange(DEEP_LINK_WEEK))
    await expect(page).toHaveURL(new RegExp(`[?&]entry=${DEEP_LINK_ENTRY.id}\\b`))

    const viewport = page.viewportSize()
    if (!viewport) throw new Error('No viewport')
    if (isMobile) {
      // Phone: a bottom sheet, full width, over the week overview.
      await expect(page.getByRole('list', { name: 'Days of the week', includeHidden: true })).toBeVisible()
      await expect
        .poll(async () => {
          const box = await detail.boundingBox()
          return box && { width: Math.round(box.width), bottom: Math.round(box.y + box.height) }
        })
        .toEqual({ width: viewport.width, bottom: viewport.height })
    } else {
      // Desktop: a full-height side panel on the right, next to the seven-column grid.
      await expect(page.getByRole('main', { includeHidden: true }).getByRole('region', { includeHidden: true })).toHaveCount(7)
      await expect(
        page.getByRole('region', { name: formatWeekdayMonthDay(addDays(DEEP_LINK_WEEK, 1)), includeHidden: true }),
      ).toBeVisible()
      await expect
        .poll(async () => {
          const box = await detail.boundingBox()
          return box && { right: Math.round(box.x + box.width), top: Math.round(box.y), height: Math.round(box.height) }
        })
        .toEqual({ right: viewport.width, top: 0, height: viewport.height })
      const box = await detail.boundingBox()
      expect(box!.width).toBeLessThan(viewport.width / 2)
    }
  })
})
