import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { AbsenceResponse, Employee, Job, PublishedDayResponse, ScheduleResponse } from '../api/types'
import { config } from '../config'
import { addWeeks, weekDays, weekRange, weekStartOf } from '../lib/dates'
import { makeAbsence, makeEmployee, makeJob, makePublishedDay, makeSchedule } from '../test/factories'
import { createFixture, fixture as defaultFixture, FIXTURE_REFS, type Fixture } from './fixture'
import { createHandlers, handlers } from './handlers'

/**
 * Task 3.2 / 3.4 (design.md Decision 12) and change task 2.6 (design.md Decision 4): the MSW
 * handlers serve the five read-only endpoints from a fixture, filter schedules, absences and
 * published days by an inclusive `from`/`to` range, and answer 400 when a bound is missing, like the
 * real Job Management service. Base URLs come from `src/config.ts`.
 */

const TODAY = '2026-12-03'
const SEED = 42

const SCHEDULES_URL = `${config.jobManagementUrl}/api/v2/job-management/schedules`
const ABSENCES_URL = `${config.jobManagementUrl}/api/v2/job-management/absences`
const PUBLISHED_DAYS_URL = `${config.jobManagementUrl}/api/v2/job-management/published-days`
const JOBS_URL = `${config.gatewayUrl}/api/v1/job`
const EMPLOYEES_URL = `${config.gatewayUrl}/api/v1/employee`

const RANGED = [
  ['schedules', SCHEDULES_URL, 'schedules'],
  ['absences', ABSENCES_URL, 'absences'],
  ['published-days', PUBLISHED_DAYS_URL, 'publishedDays'],
] as const

type RangedRecord = ScheduleResponse | AbsenceResponse | PublishedDayResponse

/**
 * Hand-built fixture with one schedule, one absence and one published day on each date around the range
 * Sun Nov 29 - Sat Dec 5, 2026: one day before, both bounds, a middle day and one day after.
 */
const BOUNDARY_DATES = ['2026-11-28', '2026-11-29', '2026-12-02', '2026-12-05', '2026-12-06'] as const

function boundaryFixture(): Fixture {
  return {
    jobs: [makeJob({ jobsId: 1 })],
    employees: [makeEmployee({ employeesId: 1 })],
    schedules: BOUNDARY_DATES.map((date, index) => makeSchedule({ jobSchedulesId: index + 1, jobsId: 1, date })),
    absences: BOUNDARY_DATES.map((date, index) => makeAbsence({ id: index + 1, employeesId: 1, date })),
    publishedDays: BOUNDARY_DATES.map((date) => makePublishedDay(date)),
  }
}

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function useFixture(data: Fixture) {
  server.use(...createHandlers({ fixture: data }))
}

async function getJson<T>(url: string): Promise<{ status: number; body: T }> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  return { status: response.status, body: (await response.json()) as T }
}

function rangeUrl(base: string, params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString()
  return query === '' ? base : `${base}?${query}`
}

describe.each(RANGED)('GET /api/v2/job-management/%s', (_name, baseUrl, key) => {
  it('includes records dated exactly `from` and exactly `to`, and excludes one day outside each', async () => {
    useFixture(boundaryFixture())

    const { status, body } = await getJson<{ date: string }[]>(rangeUrl(baseUrl, { from: '2026-11-29', to: '2026-12-05' }))

    expect(status).toBe(200)
    expect(body.map((record) => record.date)).toEqual(['2026-11-29', '2026-12-02', '2026-12-05'])
  })

  it('returns only that day when `from` equals `to`', async () => {
    useFixture(boundaryFixture())

    const { status, body } = await getJson<{ date: string }[]>(rangeUrl(baseUrl, { from: '2026-12-05', to: '2026-12-05' }))

    expect(status).toBe(200)
    expect(body.map((record) => record.date)).toEqual(['2026-12-05'])
  })

  it('returns an empty list for a range with no records', async () => {
    useFixture(boundaryFixture())

    const { status, body } = await getJson<unknown[]>(rangeUrl(baseUrl, { from: '2027-01-01', to: '2027-01-31' }))

    expect(status).toBe(200)
    expect(body).toEqual([])
  })

  it('serves the generated fixture records between two dated records, both bounds inclusive', async () => {
    const data = createFixture({ today: TODAY, seed: SEED })
    useFixture(data)
    const records = data[key] as readonly RangedRecord[]
    // Distinct dates with records: bound the range on the second and the second-to-last one, so
    // there are records on both bounds and records outside each bound.
    const dates = [...new Set(records.map((record) => record.date))].sort()
    expect(dates.length).toBeGreaterThanOrEqual(4)
    const from = dates[1] as string
    const to = dates[dates.length - 2] as string

    const { status, body } = await getJson<RangedRecord[]>(rangeUrl(baseUrl, { from, to }))

    expect(status).toBe(200)
    expect(body).toEqual(records.filter((record) => record.date >= from && record.date <= to))
    expect(body.some((record) => record.date === from)).toBe(true)
    expect(body.some((record) => record.date === to)).toBe(true)
    expect(body.some((record) => record.date === dates[0] || record.date === dates[dates.length - 1])).toBe(false)
  })

  it('serves the current week of the generated fixture for the Sunday-Saturday range', async () => {
    const data = createFixture({ today: TODAY, seed: SEED })
    useFixture(data)
    const range = weekRange(TODAY)
    const records = data[key] as readonly RangedRecord[]

    const { status, body } = await getJson<RangedRecord[]>(rangeUrl(baseUrl, { ...range }))

    expect(status).toBe(200)
    expect(body.length).toBeGreaterThan(0)
    expect(body).toEqual(records.filter((record) => weekStartOf(record.date) === range.from))
  })

  it.each([
    ['`from` is missing', { to: '2026-12-05' }],
    ['`to` is missing', { from: '2026-11-29' }],
    ['both `from` and `to` are missing', {}],
    ['`from` is empty', { from: '', to: '2026-12-05' }],
    ['`to` is empty', { from: '2026-11-29', to: '' }],
  ])('returns 400 when %s', async (_case, params: Record<string, string>) => {
    useFixture(boundaryFixture())

    const response = await fetch(rangeUrl(baseUrl, params))

    expect(response.status).toBe(400)
    const body = (await response.json()) as unknown
    expect(Array.isArray(body)).toBe(false)
  })
})

describe('GET /api/v2/job-management/published-days with the generated fixture', () => {
  it('Unpublished days in mock mode: next week\'s range omits Thursday, Friday and Saturday, and lists Sunday to Wednesday', async () => {
    const data = createFixture({ today: TODAY, seed: SEED })
    useFixture(data)
    const nextWeek = weekRange(addWeeks(TODAY, 1))
    const unpublished = FIXTURE_REFS.unpublishedDates(TODAY)

    const { status, body } = await getJson<PublishedDayResponse[]>(rangeUrl(PUBLISHED_DAYS_URL, { ...nextWeek }))

    expect(status).toBe(200)
    expect(body.map((day) => day.date)).toEqual(weekDays(nextWeek.from).slice(0, 4))
    expect(body.some((day) => unpublished.includes(day.date))).toBe(false)
    expect(body.every((day) => day.publishedBy === 'office')).toBe(true)
  })

  it('Fully published week: the current week\'s range lists all seven days', async () => {
    useFixture(createFixture({ today: TODAY, seed: SEED }))
    const range = weekRange(TODAY)

    const { status, body } = await getJson<PublishedDayResponse[]>(rangeUrl(PUBLISHED_DAYS_URL, { ...range }))

    expect(status).toBe(200)
    expect(body.map((day) => day.date)).toEqual(weekDays(range.from))
  })

  it('a range outside the fixture weeks returns an empty list (nothing published), not an error', async () => {
    useFixture(createFixture({ today: TODAY, seed: SEED }))

    const { status, body } = await getJson<PublishedDayResponse[]>(
      rangeUrl(PUBLISHED_DAYS_URL, { ...weekRange(addWeeks(TODAY, 5)) }),
    )

    expect(status).toBe(200)
    expect(body).toEqual([])
  })
})

describe('Catalog endpoints on the gateway', () => {
  it('GET /api/v1/job returns the fixture jobs', async () => {
    const data = createFixture({ today: TODAY, seed: SEED })
    useFixture(data)

    const { status, body } = await getJson<Job[]>(JOBS_URL)

    expect(status).toBe(200)
    expect(body).toEqual(data.jobs)
    expect(body.length).toBeGreaterThan(0)
  })

  it('GET /api/v1/employee returns the fixture employees', async () => {
    const data = createFixture({ today: TODAY, seed: SEED })
    useFixture(data)

    const { status, body } = await getJson<Employee[]>(EMPLOYEES_URL)

    expect(status).toBe(200)
    expect(body).toEqual(data.employees)
    expect(body.length).toBeGreaterThan(0)
  })

  it('ignores any query string on the catalog endpoints', async () => {
    const data = boundaryFixture()
    useFixture(data)

    expect((await getJson<Job[]>(`${JOBS_URL}?from=2026-11-29`)).body).toEqual(data.jobs)
    expect((await getJson<Employee[]>(`${EMPLOYEES_URL}?page=2`)).body).toEqual(data.employees)
  })
})

describe('Base URLs', () => {
  it('serves the ranged endpoints on the Job Management URL and the catalogs on the gateway URL from config', () => {
    const paths = createHandlers({ fixture: boundaryFixture() }).map((handler) => handler.info.path)

    expect(paths).toEqual([SCHEDULES_URL, ABSENCES_URL, PUBLISHED_DAYS_URL, JOBS_URL, EMPLOYEES_URL])
  })

  it('serves only GET requests (read-only)', () => {
    const methods = createHandlers({ fixture: boundaryFixture() }).map((handler) => handler.info.method)

    expect(methods).toEqual(['GET', 'GET', 'GET', 'GET', 'GET'])
  })

  it('honors custom base URLs passed in the options', async () => {
    const data = boundaryFixture()
    server.use(
      ...createHandlers({ fixture: data, jobManagementUrl: 'http://jm.test', gatewayUrl: 'http://gateway.test' }),
    )

    const schedules = await getJson<ScheduleResponse[]>(
      'http://jm.test/api/v2/job-management/schedules?from=2026-11-29&to=2026-11-29',
    )
    const publishedDays = await getJson<PublishedDayResponse[]>(
      'http://jm.test/api/v2/job-management/published-days?from=2026-11-29&to=2026-11-29',
    )
    const jobs = await getJson<Job[]>('http://gateway.test/api/v1/job')

    expect(schedules.body.map((schedule) => schedule.date)).toEqual(['2026-11-29'])
    expect(publishedDays.body.map((day) => day.date)).toEqual(['2026-11-29'])
    expect(jobs.body).toEqual(data.jobs)
  })
})

describe('Default `handlers` export', () => {
  it('serves the module fixture (relative to today) for one of its weeks', async () => {
    server.use(...handlers)
    const middle = defaultFixture.schedules[Math.floor(defaultFixture.schedules.length / 2)]
    expect(middle).toBeDefined()
    const range = weekRange(middle?.date ?? TODAY)

    const { status, body } = await getJson<ScheduleResponse[]>(rangeUrl(SCHEDULES_URL, { ...range }))

    expect(status).toBe(200)
    expect(body).toEqual(defaultFixture.schedules.filter((s) => s.date >= range.from && s.date <= range.to))
    expect(body.length).toBeGreaterThan(0)
  })
  it('serves the module fixture\'s published days, leaving out the unpublished dates of next week', async () => {
    server.use(...handlers)
    const unpublished = FIXTURE_REFS.unpublishedDates()
    const range = weekRange(unpublished[0] ?? TODAY)

    const { status, body } = await getJson<PublishedDayResponse[]>(rangeUrl(PUBLISHED_DAYS_URL, { ...range }))

    expect(status).toBe(200)
    expect(body).toEqual(defaultFixture.publishedDays.filter((d) => d.date >= range.from && d.date <= range.to))
    expect(body.map((day) => day.date)).toEqual(weekDays(range.from).filter((date) => !unpublished.includes(date)))
  })
})
