import { expect, test, type BrowserContext, type Page, type Request } from '@playwright/test'
import { addDays, formatWeekRange, formatWeekdayMonthDay, todayIso, weekRange, weekStartOf, type DateRange } from '../src/lib/dates'
import { UNPUBLISHED_DAY_MESSAGE } from '../src/lib/schedule'
import { FIXTURE_REFS, createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy path of change brand-light-theme-published-days, group 4 (tasks.md 4.3; schedule-publication
 * spec "Publication status is read-only", scenario "Browsing the schedule"), against the dev server in
 * mock mode on both projects. Every request the browser context sends is recorded while the user
 * browses the current and the next week, "Everyone" and "My week", a job filter and an employee
 * filter, a day view (phone) or the grid (desktop), and an open job detail. Then:
 * - at least one request reached `published-days`;
 * - every `published-days` request is a GET;
 * - no request to the Job Management API or the gateway uses another method (the app is read-only).
 *
 * The APIs are matched by path (`/api/v2/job-management/` and `/api/v1/`), whatever their base URL:
 * `src/config.ts` reads `import.meta.env`, which only exists inside Vite. Vite's module and HMR
 * requests and the static assets never use those paths, so they are left out.
 *
 * The recorder listens on the browser context, so it sees the page's requests (answered by the MSW
 * service worker) and any request the service worker itself would send on to the network.
 *
 * Maria Lopez (FIXTURE_REFS.myScheduleEmployeeId) is the chosen employee, starting in "Everyone"; the
 * fixture scripts her on job 2402 on Monday of the current week. Dates and names come from today and
 * the fixture, never hard-coded.
 */

const TODAY = todayIso()
const WEEK_START = weekStartOf(TODAY)
const NEXT_WEEK_START = addDays(WEEK_START, 7)
const MONDAY = formatWeekdayMonthDay(addDays(WEEK_START, 1))
const NEXT_THURSDAY = FIXTURE_REFS.unpublishedDates(TODAY)[0]!
const FIXTURE = createFixture({ today: TODAY })
const SMITH = FIXTURE.employees.find((employee) => employee.employeesId === FIXTURE_REFS.smithEmployeeId)!
const SMITH_NAME = `${SMITH.firstName} ${SMITH.lastName}`

const PUBLISHED_DAYS_PATH = '/api/v2/job-management/published-days'
const API_PATH_PREFIXES = ['/api/v2/job-management/', '/api/v1/']

interface RecordedRequest {
  method: string
  url: URL
}

/** Records every request of the browser context, from before the first navigation. */
function recordRequests(context: BrowserContext): RecordedRequest[] {
  const requests: RecordedRequest[] = []
  context.on('request', (request: Request) => {
    requests.push({ method: request.method(), url: new URL(request.url()) })
  })
  return requests
}

function isApiRequest(request: RecordedRequest): boolean {
  return API_PATH_PREFIXES.some((prefix) => request.url.pathname.startsWith(prefix))
}

function isPublishedDaysRequest(request: RecordedRequest): boolean {
  return request.url.pathname === PUBLISHED_DAYS_PATH
}

function isPublishedDaysRequestFor(request: RecordedRequest, range: DateRange): boolean {
  return (
    isPublishedDaysRequest(request) &&
    request.url.searchParams.get('from') === range.from &&
    request.url.searchParams.get('to') === range.to
  )
}

function formatRequest(request: RecordedRequest): string {
  return `${request.method} ${request.url.pathname}${request.url.search}`
}

/** Chooses Maria Lopez in "Everyone" mode (`sq.mode.v2`), so both modes are available. */
async function chooseMariaInEveryone(page: Page) {
  await page.addInitScript((employeeId) => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ employeeId }))
    window.localStorage.setItem('sq.mode.v2', 'everyone')
  }, FIXTURE_REFS.myScheduleEmployeeId)
}

function phoneDayRow(page: Page, dayName: string) {
  return page
    .getByRole('list', { name: 'Days of the week' })
    .getByRole('button', { name: new RegExp(`^${dayName}[,:]`) })
}

/** Switches to "My week" and back to "Everyone". */
async function browseBothModes(page: Page) {
  const myWeek = page.getByRole('radio', { name: 'My week' })
  const everyone = page.getByRole('radio', { name: 'Everyone' })
  await myWeek.click()
  await expect(myWeek).toHaveAttribute('aria-checked', 'true')
  await everyone.click()
  await expect(everyone).toHaveAttribute('aria-checked', 'true')
}

/** Applies a job filter (2402), then an employee filter (Daniel Smith), clearing each one. */
async function browseFilters(page: Page) {
  const search = page.getByRole('combobox', { name: 'Search job or employee' })
  const suggestions = page.getByRole('listbox', { name: 'Suggestions' })
  const clear = page.getByRole('button', { name: 'Clear filter' })
  // The filter chip sits in the header; the employee's name also shows in the week's crews.
  const header = page.getByRole('banner')

  await search.fill('2402')
  await suggestions.getByRole('option', { name: /#2402/ }).click()
  await expect(header.getByText('Job 2402', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/[?&]job=102\b/)
  await clear.click()
  await expect(clear).toBeHidden()

  await search.fill(SMITH.lastName)
  await suggestions.getByRole('option', { name: new RegExp(`^${SMITH_NAME}`) }).click()
  await expect(header.getByText(SMITH_NAME, { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`[?&]employee=${SMITH.employeesId}\\b`))
  await clear.click()
  await expect(clear).toBeHidden()
}

/** Goes to the next week and checks it loaded: its Thursday shows the unpublished-day notice. */
async function goToNextWeek(page: Page, isMobile: boolean) {
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByRole('navigation', { name: 'Week navigation' })).toContainText(formatWeekRange(NEXT_WEEK_START))
  const thursday = isMobile
    ? phoneDayRow(page, formatWeekdayMonthDay(NEXT_THURSDAY))
    : page.getByRole('region', { name: formatWeekdayMonthDay(NEXT_THURSDAY) })
  await expect(thursday).toContainText(UNPUBLISHED_DAY_MESSAGE)
}

/**
 * Waits until the browsing has produced the published-days requests for the current week, the next
 * week and the week after it (prefetched only once the next week is shown), then checks the methods.
 */
async function expectOnlyReadRequests(requests: RecordedRequest[]) {
  const ranges = [WEEK_START, NEXT_WEEK_START, addDays(NEXT_WEEK_START, 7)].map(weekRange)
  for (const range of ranges) {
    await expect
      .poll(() => requests.some((request) => isPublishedDaysRequestFor(request, range)), {
        message: `a published-days request for ${range.from}..${range.to}`,
      })
      .toBe(true)
  }

  const publishedDays = requests.filter(isPublishedDaysRequest)
  expect(publishedDays.length, 'published-days requests').toBeGreaterThan(0)
  expect(publishedDays.filter((request) => request.method !== 'GET').map(formatRequest), 'non-GET published-days requests').toEqual([])

  const api = requests.filter(isApiRequest)
  expect(api.filter((request) => request.method !== 'GET').map(formatRequest), 'non-GET API requests').toEqual([])
}

test.describe('Browsing the schedule', () => {
  test.beforeEach(async ({ page }) => {
    await chooseMariaInEveryone(page)
  })

  test(
    'phone: weeks, modes, filters, a day view and a job detail send only GET requests to the APIs',
    { tag: '@mobile' },
    async ({ context, page }) => {
      const requests = recordRequests(context)
      await page.goto('/')
      // The day picker opens on load (change phone-start-day-picker): dismiss it for the week overview.
      await dismissDayPicker(page)

      const monday = phoneDayRow(page, MONDAY)
      await expect(monday).toContainText('2402')

      await browseBothModes(page)
      await browseFilters(page)

      // Day view, then the job detail (bottom sheet); Back closes it, then "Week view" in the header
      // returns to the week (change quieter-start-and-day-nav).
      await monday.click()
      const agenda = page.getByRole('region', { name: /^Monday/ })
      await expect(agenda).toBeVisible()
      await agenda.getByRole('button').filter({ hasText: '#2402' }).click()
      const sheet = page.getByRole('dialog', { name: /^#2402 / })
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('list', { name: 'Crew' })).toBeVisible()
      await page.goBack()
      await expect(sheet).toBeHidden()
      await page
        .getByRole('navigation', { name: 'Day navigation' })
        .getByRole('button', { name: 'Back to week view', exact: true })
        .click()
      await expect(monday).toBeVisible()

      await goToNextWeek(page, true)
      await browseBothModes(page)

      await expectOnlyReadRequests(requests)
    },
  )

  test(
    'desktop: weeks, modes, filters, the grid and a job detail send only GET requests to the APIs',
    { tag: '@desktop' },
    async ({ context, page }) => {
      const requests = recordRequests(context)
      await page.goto('/')

      const columns = page.getByRole('main').getByRole('region')
      await expect(columns).toHaveCount(7)
      const monday = page.getByRole('region', { name: MONDAY })
      await expect(monday.getByRole('button').filter({ hasText: '#2402' })).toBeVisible()

      await browseBothModes(page)
      await browseFilters(page)

      // The grid's job detail (side panel); Escape closes it.
      await monday.getByRole('button').filter({ hasText: '#2402' }).click()
      const panel = page.getByRole('dialog', { name: /^#2402 / })
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('list', { name: 'Crew' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      await goToNextWeek(page, false)
      await expect(columns).toHaveCount(7)
      await browseBothModes(page)

      await expectOnlyReadRequests(requests)
    },
  )
})
