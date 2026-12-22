import { expect, test, type Page } from '@playwright/test'
import { addDays, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy path of change day-view-all-names-and-comments, group 1 (tasks.md 1.8; schedule-browsing
 * "Comment indicator on job cards": "Job with a comment", "Reading the comment", "Closing the
 * comment"), against the dev server in mock mode, on both projects: the phone day view (mobile) and
 * the week grid (desktop). Activate "Show comment" on a job with a comment, read it, check that no
 * job detail opened, and close it with Escape.
 *
 * The job and its comment are derived from the fixture (relative to today), never hard-coded.
 */

const TODAY = todayIso()
const WEEK_START = weekStartOf(TODAY)
const MONDAY = addDays(WEEK_START, 1)
const FIXTURE = createFixture({ today: TODAY })

/** The first job on this week's Monday that is in the catalog and has a comment. */
const JOB = (() => {
  for (const schedule of FIXTURE.schedules) {
    const job = FIXTURE.jobs.find((candidate) => candidate.jobsId === schedule.jobsId)
    const comment = (schedule.scheduleComment ?? '').trim()
    if (schedule.date === MONDAY && job && comment !== '') {
      return { number: job.number, name: job.name, comment }
    }
  }
  throw new Error(`The fixture has no catalog job with a comment on ${MONDAY}`)
})()

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

/** Monday's job list: the phone day view (opened from the week overview) or the grid column. */
async function mondayJobs(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page
      .getByRole('list', { name: 'Days of the week' })
      .getByRole('button', { name: new RegExp(`^${formatWeekdayMonthDay(MONDAY)}[,:]`) })
      .click()
    const agenda = page.getByRole('region', { name: /^Monday/ })
    await expect(agenda).toBeVisible()
    return agenda.getByRole('list', { name: 'Jobs' })
  }
  const column = page.getByRole('main').getByRole('region', { name: formatWeekdayMonthDay(MONDAY) })
  await expect(column).toBeVisible()
  return column.getByRole('list', { name: 'Jobs' })
}

test('a job with a comment -> "Show comment" shows it, no job detail opens -> Escape closes it', async ({ page, isMobile }) => {
  await skipIdentity(page)
  await page.goto('/')
  // Phones open the day picker on load (change phone-start-day-picker): dismiss it for the week.
  if (isMobile) await dismissDayPicker(page)

  const jobs = await mondayJobs(page, isMobile)
  const card = jobs
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: new RegExp(`^#${JOB.number}\\b`) }) })
  await expect(card).toHaveCount(1)

  // Job with a comment: the card shows the comment icon.
  const icon = card.getByRole('button', { name: 'Show comment', exact: true })
  await expect(icon).toBeVisible()

  // Reading the comment: a popover with the full comment, on screen; no job detail.
  await icon.click()
  const popover = page.getByRole('dialog', { name: 'Comment', exact: true })
  await expect(popover).toBeVisible()
  await expect(popover).toContainText(JOB.comment)
  await expect(popover).toBeInViewport()
  await expect(page.getByRole('dialog', { name: `#${JOB.number} ${JOB.name}` })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page).not.toHaveURL(/[?&]entry=/)

  // Closing the comment: Escape closes it; the view is unchanged and focus is back on the icon.
  await page.keyboard.press('Escape')
  await expect(popover).toBeHidden()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(icon).toBeFocused()
  await expect(card.getByRole('button', { name: new RegExp(`^#${JOB.number}\\b`) })).toBeVisible()
  await expect(page).not.toHaveURL(/[?&]entry=/)
})
