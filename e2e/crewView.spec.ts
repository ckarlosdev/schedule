import { expect, test, type Page } from '@playwright/test'
import { addDays, todayIso, weekStartOf } from '../src/lib/dates'
import { createFixture } from '../src/mocks/fixture'

/**
 * Happy path of change day-view-all-names-and-comments, group 3 (tasks.md 3.4; schedule-browsing
 * "Crew view on the phone day view": "Default view", "Summary view", "View remembered"), against the
 * dev server in mock mode, on the mobile project only (the switch exists only below 768px): a
 * published day opens with "All names" on and the address under the job name; turning it off shows
 * the "+N" summary; after a reload it stays off.
 *
 * The day, the job, its address and its crew are derived from today and the fixture, never
 * hard-coded.
 */

const TODAY = todayIso()
const WEEK_START = weekStartOf(TODAY)
const MONDAY = addDays(WEEK_START, 1)
const FIXTURE = createFixture({ today: TODAY })
const SUMMARY_MAX = 3

/** The first catalog job on this week's Monday with an address and a crew larger than the summary. */
const JOB = (() => {
  for (const schedule of FIXTURE.schedules) {
    const job = FIXTURE.jobs.find((candidate) => candidate.jobsId === schedule.jobsId)
    const crew = schedule.employeesIds.map((id) => FIXTURE.employees.find((employee) => employee.employeesId === id))
    if (
      schedule.date === MONDAY &&
      job &&
      job.address.trim() !== '' &&
      crew.length > SUMMARY_MAX &&
      crew.every((employee) => employee !== undefined)
    ) {
      return {
        number: job.number,
        name: job.name,
        address: job.address,
        crew: crew.map((employee) => ({ name: `${employee!.firstName} ${employee!.lastName}`, title: employee!.title })),
      }
    }
  }
  throw new Error(`The fixture has no catalog job with an address and a crew over ${SUMMARY_MAX} on ${MONDAY}`)
})()

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

test.describe('mobile', { tag: '@mobile' }, () => {
  test('a published day opens with "All names" -> turning it off shows "+N" -> it stays off after a reload', async ({ page }) => {
    await skipIdentity(page)
    await page.goto(`/?week=${WEEK_START}&day=${MONDAY}`)

    const agenda = page.getByRole('region', { name: /^Monday/ })
    await expect(agenda).toBeVisible()
    const crewSwitch = agenda.getByRole('switch', { name: 'All names', exact: true })
    const card = agenda
      .getByRole('list', { name: 'Jobs' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: new RegExp(`^#${JOB.number}\\b`) }) })
    await expect(card).toHaveCount(1)
    const address = card.getByRole('link', { name: JOB.address, exact: true })
    const extra = card.getByText(`+${JOB.crew.length - SUMMARY_MAX}`, { exact: true })

    // Default view: "All names" is on; the address sits under the job name, then every crew member
    // with their title.
    await expect(crewSwitch).toBeVisible()
    await expect(crewSwitch).toHaveAttribute('aria-checked', 'true')
    const name = card.getByText(JOB.name, { exact: true })
    await expect(name).toBeVisible()
    await expect(address).toBeVisible()
    const nameBox = await name.boundingBox()
    const addressBox = await address.boundingBox()
    // The link's 44px hit area overlaps the line above by design, so compare its middle.
    expect(addressBox!.y + addressBox!.height / 2).toBeGreaterThan(nameBox!.y + nameBox!.height)
    const crewList = card.getByRole('list')
    await expect(crewList.getByRole('listitem')).toHaveCount(JOB.crew.length)
    for (const member of JOB.crew) {
      const row = crewList.getByRole('listitem').filter({ hasText: member.name })
      await expect(row).toBeVisible()
      await expect(row).toContainText(member.title)
    }
    await expect(extra).toHaveCount(0)

    // Summary view: turning it off shows the first names and "+N", without the address.
    await crewSwitch.click()
    await expect(crewSwitch).toHaveAttribute('aria-checked', 'false')
    await expect(extra).toBeVisible()
    await expect(address).toHaveCount(0)
    await expect(card.getByRole('list')).toHaveCount(0)
    expect(await page.evaluate(() => window.localStorage.getItem('sq.crewView'))).toBe('summary')

    // View remembered: after a reload the switch is still off.
    await page.reload()
    await expect(agenda).toBeVisible()
    await expect(crewSwitch).toHaveAttribute('aria-checked', 'false')
    await expect(extra).toBeVisible()
    await expect(address).toHaveCount(0)
  })
})
