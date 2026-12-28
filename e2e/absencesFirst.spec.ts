import { expect, test, type Locator, type Page } from '@playwright/test'
import { addDays, formatWeekdayMonthDay, todayIso, weekStartOf } from '../src/lib/dates'
import { createFixture } from '../src/mocks/fixture'
import { dismissDayPicker } from './dayPicker'

/**
 * Happy path of change absences-first-and-crew-count, group 1 (tasks.md 1.6; schedule-browsing
 * "Opening a day", "Absences before jobs in a column" and "Crew count on job cards"), against the dev
 * server in mock mode:
 * - mobile: open a day with absences; "Absent (N)" comes before the first job card, and a card shows
 *   its crew count;
 * - desktop: a column with absences shows them before its first job.
 *
 * The day, the absence count and the job are derived from today and the fixture, never hard-coded.
 */

const TODAY = todayIso()
const WEEK_START = weekStartOf(TODAY)
const FIXTURE = createFixture({ today: TODAY })

/** This week's first day with both absences and catalog jobs (every day of this week is published). */
const DAY = (() => {
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(WEEK_START, offset)
    const absences = FIXTURE.absences.filter((absence) => absence.date === date)
    const schedules = FIXTURE.schedules.filter((schedule) => schedule.date === date)
    const job = schedules
      .map((schedule) => ({ schedule, job: FIXTURE.jobs.find((candidate) => candidate.jobsId === schedule.jobsId) }))
      .find(({ schedule, job }) => job && schedule.employeesIds.length > 1)
    if (absences.length > 0 && job?.job) {
      return {
        date,
        name: formatWeekdayMonthDay(date),
        absenceCount: absences.length,
        job: { number: job.job.number, name: job.job.name, crewCount: job.schedule.employeesIds.length },
      }
    }
  }
  throw new Error(`The fixture has no day with absences and a catalog job in the week of ${WEEK_START}`)
})()

const ABSENT_HEADING = `Absent (${DAY.absenceCount})`

/** Stores "continue without choosing" ("Not set", "Everyone"), as a returning device would. */
async function skipIdentity(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  })
}

/** Whether `second` comes after `first` in the document. */
async function follows(first: Locator, second: Locator): Promise<boolean> {
  const other = await second.elementHandle()
  return first.evaluate(
    (element, target) => Boolean(target && element.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING),
    other,
  )
}

/** Whether `upper` sits above `lower` on screen. */
async function isAbove(upper: Locator, lower: Locator): Promise<boolean> {
  const upperBox = await upper.boundingBox()
  const lowerBox = await lower.boundingBox()
  return Boolean(upperBox && lowerBox && upperBox.y + upperBox.height <= lowerBox.y)
}

/** The card button of `number`: its name starts with the job number. */
function cardButton(container: Locator, number: string): Locator {
  return container.getByRole('button', { name: new RegExp(`^#${number}\\b`) })
}

test.describe('mobile', { tag: '@mobile' }, () => {
  test('open a day with absences -> "Absent (N)" comes before the first job card -> a card shows its crew count', async ({ page }) => {
    await skipIdentity(page)
    await page.goto('/')
    await dismissDayPicker(page)

    await page
      .getByRole('list', { name: 'Days of the week' })
      .getByRole('button', { name: new RegExp(`^${DAY.name}[,:]`) })
      .click()
    const agenda = page.getByRole('region', { name: new RegExp(`^${DAY.name.split(',')[0]}`) })
    await expect(agenda).toBeVisible()

    // Opening a day: the absences come right after the summary line, before the first job.
    const absentHeading = agenda.getByRole('heading', { name: ABSENT_HEADING, exact: true })
    const absences = agenda.getByRole('list', { name: ABSENT_HEADING, exact: true })
    await expect(absentHeading).toBeVisible()
    await expect(absences.getByRole('listitem')).toHaveCount(DAY.absenceCount)
    const firstCard = agenda.getByRole('list', { name: 'Jobs' }).getByRole('button', { name: /^#/ }).first()
    await expect(firstCard).toBeVisible()
    expect(await follows(agenda.getByRole('heading', { level: 2 }), absentHeading)).toBe(true)
    expect(await follows(absences, firstCard)).toBe(true)
    expect(await isAbove(absences, firstCard)).toBe(true)

    // Crew count on job cards: the people icon and the number next to the start time, read as
    // "N employees" in the card button's name (number, start time, count, name).
    const card = cardButton(agenda, DAY.job.number)
    await expect(card).toHaveAccessibleName(
      new RegExp(`^#${DAY.job.number} \\d{1,2}:\\d{2} [AP]M ${DAY.job.crewCount} employees ${escapeRegExp(DAY.job.name)}$`),
    )
    const count = card.getByText(`${DAY.job.crewCount} employees`, { exact: true })
    await expect(count).toBeVisible()
    await expect(count.locator('svg')).toBeVisible()
    // Only the number shows; the unit is visually hidden.
    expect(await visibleOwnText(count)).toBe(String(DAY.job.crewCount))
  })
})

test.describe('desktop', { tag: '@desktop' }, () => {
  test('a column with absences shows them right under the date, before its first job', async ({ page }) => {
    await skipIdentity(page)
    await page.goto('/')

    const column = page.getByRole('region', { name: DAY.name, exact: true })
    await expect(column).toBeVisible()
    const absentHeading = column.getByRole('heading', { name: ABSENT_HEADING, exact: true })
    const absences = column.getByRole('list', { name: ABSENT_HEADING, exact: true })
    await expect(absentHeading).toBeVisible()
    await expect(absences.getByRole('listitem')).toHaveCount(DAY.absenceCount)
    const firstCard = column.getByRole('list', { name: 'Jobs' }).getByRole('button', { name: /^#/ }).first()
    await expect(firstCard).toBeVisible()
    expect(await follows(absences, firstCard)).toBe(true)
    expect(await isAbove(absences, firstCard)).toBe(true)

    // The grid cards show the crew count too.
    await expect(cardButton(column, DAY.job.number)).toHaveAccessibleName(
      new RegExp(`^#${DAY.job.number} \\d{1,2}:\\d{2} [AP]M ${DAY.job.crewCount} employees ${escapeRegExp(DAY.job.name)}$`),
    )
  })
})

/** The text of `locator`'s own text nodes, without its children (the visually hidden unit). */
function visibleOwnText(locator: Locator): Promise<string> {
  return locator.evaluate((element) =>
    Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .trim(),
  )
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
