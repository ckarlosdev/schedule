import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { config } from '../config'
import { makeAbsence, makeEmployee, makeJob, makeSchedule } from '../test/factories'
import {
  absencesUrl,
  ApiError,
  employeesUrl,
  fetchAbsences,
  fetchEmployees,
  fetchJobs,
  fetchPublishedDays,
  fetchSchedules,
  getJson,
  jobsUrl,
  publishedDaysUrl,
  schedulesUrl,
} from './client'
import type { PublishedDayResponse } from './types'

const WEEK_OF_NOV_29 = { from: '2026-11-29', to: '2026-12-05' }

const SCHEDULES_ENDPOINT = `${config.jobManagementUrl}/api/v2/job-management/schedules`
const ABSENCES_ENDPOINT = `${config.jobManagementUrl}/api/v2/job-management/absences`
const PUBLISHED_DAYS_ENDPOINT = `${config.jobManagementUrl}/api/v2/job-management/published-days`
const JOBS_ENDPOINT = `${config.gatewayUrl}/api/v1/job`
const EMPLOYEES_ENDPOINT = `${config.gatewayUrl}/api/v1/employee`

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('URL building', () => {
  describe('Load schedules and absences for the visible date range', () => {
    it('Viewing the week of Nov 29, 2026: the schedules URL carries from=2026-11-29 and to=2026-12-05', () => {
      const url = new URL(schedulesUrl(WEEK_OF_NOV_29))

      expect(`${url.origin}${url.pathname}`).toBe(SCHEDULES_ENDPOINT)
      expect(url.searchParams.get('from')).toBe('2026-11-29')
      expect(url.searchParams.get('to')).toBe('2026-12-05')
      expect([...url.searchParams.keys()]).toEqual(['from', 'to'])
    })

    it('Viewing the week of Nov 29, 2026: the absences URL carries from=2026-11-29 and to=2026-12-05', () => {
      const url = new URL(absencesUrl(WEEK_OF_NOV_29))

      expect(`${url.origin}${url.pathname}`).toBe(ABSENCES_ENDPOINT)
      expect(url.searchParams.get('from')).toBe('2026-11-29')
      expect(url.searchParams.get('to')).toBe('2026-12-05')
      expect([...url.searchParams.keys()]).toEqual(['from', 'to'])
    })

    it('builds the exact schedules and absences URLs on the Job Management base URL', () => {
      expect(schedulesUrl(WEEK_OF_NOV_29)).toBe(
        `${config.jobManagementUrl}/api/v2/job-management/schedules?from=2026-11-29&to=2026-12-05`,
      )
      expect(absencesUrl(WEEK_OF_NOV_29)).toBe(
        `${config.jobManagementUrl}/api/v2/job-management/absences?from=2026-11-29&to=2026-12-05`,
      )
    })

    it('Viewing the week of Nov 29, 2026: the published-days URL carries from=2026-11-29 and to=2026-12-05', () => {
      const url = new URL(publishedDaysUrl(WEEK_OF_NOV_29))

      expect(`${url.origin}${url.pathname}`).toBe(PUBLISHED_DAYS_ENDPOINT)
      expect(url.searchParams.get('from')).toBe('2026-11-29')
      expect(url.searchParams.get('to')).toBe('2026-12-05')
      expect([...url.searchParams.keys()]).toEqual(['from', 'to'])
    })

    it('builds the exact published-days URL on the Job Management base URL', () => {
      expect(publishedDaysUrl(WEEK_OF_NOV_29)).toBe(
        `${config.jobManagementUrl}/api/v2/job-management/published-days?from=2026-11-29&to=2026-12-05`,
      )
      expect(publishedDaysUrl({ from: '2026-12-27', to: '2027-01-02' })).toMatch(
        /\/published-days\?from=2026-12-27&to=2027-01-02$/,
      )
    })

    it('sends the dates as given, as plain YYYY-MM-DD strings', () => {
      expect(schedulesUrl({ from: '2026-12-27', to: '2027-01-02' })).toMatch(/\?from=2026-12-27&to=2027-01-02$/)
    })
  })

  describe('Load job and employee catalogs', () => {
    it('builds the job catalog URL on the gateway base URL', () => {
      expect(jobsUrl()).toBe(`${config.gatewayUrl}/api/v1/job`)
    })

    it('builds the employee catalog URL on the gateway base URL', () => {
      expect(employeesUrl()).toBe(`${config.gatewayUrl}/api/v1/employee`)
    })
  })

  describe('Configurable service endpoints', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
      vi.resetModules()
    })

    it('Switching from local to production backend: schedules, absences and published days are requested from the production service', async () => {
      vi.stubEnv('VITE_JOB_MANAGEMENT_URL', 'https://jm.example.com/')
      vi.stubEnv('VITE_GATEWAY_URL', 'https://gateway.example.com')
      vi.resetModules()

      const client = await import('./client')

      expect(client.schedulesUrl(WEEK_OF_NOV_29)).toBe(
        'https://jm.example.com/api/v2/job-management/schedules?from=2026-11-29&to=2026-12-05',
      )
      expect(client.absencesUrl(WEEK_OF_NOV_29)).toBe(
        'https://jm.example.com/api/v2/job-management/absences?from=2026-11-29&to=2026-12-05',
      )
      expect(client.publishedDaysUrl(WEEK_OF_NOV_29)).toBe(
        'https://jm.example.com/api/v2/job-management/published-days?from=2026-11-29&to=2026-12-05',
      )
      expect(client.jobsUrl()).toBe('https://gateway.example.com/api/v1/job')
      expect(client.employeesUrl()).toBe('https://gateway.example.com/api/v1/employee')
    })

    it('uses the defaults from design.md Decision 12 when the variables are unset', async () => {
      vi.stubEnv('VITE_JOB_MANAGEMENT_URL', undefined)
      vi.stubEnv('VITE_GATEWAY_URL', undefined)
      vi.resetModules()

      const client = await import('./client')

      expect(client.schedulesUrl(WEEK_OF_NOV_29)).toBe(
        'http://localhost:8083/api/v2/job-management/schedules?from=2026-11-29&to=2026-12-05',
      )
      expect(client.jobsUrl()).toBe('https://api-gateway-px44.onrender.com/api/v1/job')
      expect(client.employeesUrl()).toBe('https://api-gateway-px44.onrender.com/api/v1/employee')
    })
  })
})

describe('fetch functions', () => {
  it('fetchSchedules sends a GET with from/to and returns the parsed schedules', async () => {
    const schedules = [makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: '2026-11-30' })]
    const requests: Request[] = []
    server.use(
      http.get(SCHEDULES_ENDPOINT, ({ request }) => {
        requests.push(request.clone())
        return HttpResponse.json(schedules)
      }),
    )

    await expect(fetchSchedules(WEEK_OF_NOV_29)).resolves.toEqual(schedules)

    expect(requests).toHaveLength(1)
    const [request] = requests
    const url = new URL(request!.url)
    expect(request!.method).toBe('GET')
    expect(request!.headers.get('accept')).toBe('application/json')
    expect(url.searchParams.get('from')).toBe('2026-11-29')
    expect(url.searchParams.get('to')).toBe('2026-12-05')
  })

  it('fetchAbsences sends a GET with from/to and returns the parsed absences', async () => {
    const absences = [makeAbsence({ id: 7, employeesId: 33, date: '2026-12-03', absenceComment: 'Doctor' })]
    let requestedUrl = ''
    let method = ''
    server.use(
      http.get(ABSENCES_ENDPOINT, ({ request }) => {
        requestedUrl = request.url
        method = request.method
        return HttpResponse.json(absences)
      }),
    )

    await expect(fetchAbsences(WEEK_OF_NOV_29)).resolves.toEqual(absences)

    expect(method).toBe('GET')
    expect(requestedUrl).toBe(absencesUrl(WEEK_OF_NOV_29))
  })

  it('fetchPublishedDays sends a GET with from/to and returns the parsed published days', async () => {
    const publishedDays: PublishedDayResponse[] = [
      { date: '2026-11-30', publishedAt: '2026-11-29T18:00:00', publishedBy: 'office' },
      { date: '2026-12-01', publishedAt: '2026-11-30T18:00:00', publishedBy: 'office' },
    ]
    const requests: Request[] = []
    server.use(
      http.all(PUBLISHED_DAYS_ENDPOINT, ({ request }) => {
        requests.push(request.clone())
        return HttpResponse.json(publishedDays)
      }),
    )

    await expect(fetchPublishedDays(WEEK_OF_NOV_29)).resolves.toEqual(publishedDays)

    expect(requests).toHaveLength(1)
    const [request] = requests
    expect(request!.method).toBe('GET')
    expect(request!.headers.get('accept')).toBe('application/json')
    expect(request!.url).toBe(publishedDaysUrl(WEEK_OF_NOV_29))
  })

  it('Published days unavailable: fetchPublishedDays rejects with ApiError on a 500 (it is not turned into "nothing published")', async () => {
    server.use(http.get(PUBLISHED_DAYS_ENDPOINT, () => new HttpResponse(null, { status: 500 })))

    await expect(fetchPublishedDays(WEEK_OF_NOV_29)).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
      url: publishedDaysUrl(WEEK_OF_NOV_29),
    })
  })

  it('Catalogs loaded on startup: fetchJobs requests the job catalog from the gateway', async () => {
    const jobs = [makeJob({ jobsId: 157, number: '2559', name: 'Smith Residence' })]
    let requestedUrl = ''
    server.use(
      http.get(JOBS_ENDPOINT, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json(jobs)
      }),
    )

    await expect(fetchJobs()).resolves.toEqual(jobs)
    expect(requestedUrl).toBe(jobsUrl())
  })

  it('Catalogs loaded on startup: fetchEmployees requests the employee catalog from the gateway', async () => {
    const employees = [makeEmployee({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt' })]
    let requestedUrl = ''
    server.use(
      http.get(EMPLOYEES_ENDPOINT, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json(employees)
      }),
    )

    await expect(fetchEmployees()).resolves.toEqual(employees)
    expect(requestedUrl).toBe(employeesUrl())
  })

  it('Backend unreachable: a non-2xx response rejects with ApiError carrying the status and URL', async () => {
    server.use(http.get(SCHEDULES_ENDPOINT, () => new HttpResponse(null, { status: 500 })))

    const error = await fetchSchedules(WEEK_OF_NOV_29).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      name: 'ApiError',
      status: 500,
      url: schedulesUrl(WEEK_OF_NOV_29),
    })
    expect((error as ApiError).message).toContain('500')
  })

  it('rejects with ApiError on a 400 (missing parameters) instead of returning an empty list', async () => {
    server.use(http.get(ABSENCES_ENDPOINT, () => HttpResponse.json({ message: 'bad request' }, { status: 400 })))

    await expect(fetchAbsences(WEEK_OF_NOV_29)).rejects.toMatchObject({ name: 'ApiError', status: 400 })
  })

  it('Backend unreachable: a network failure rejects (it is not turned into empty data)', async () => {
    server.use(http.get(JOBS_ENDPOINT, () => HttpResponse.error()))

    await expect(fetchJobs()).rejects.toBeInstanceOf(Error)
  })

  it('getJson passes the abort signal to fetch', async () => {
    server.use(http.get(EMPLOYEES_ENDPOINT, () => HttpResponse.json([])))
    const controller = new AbortController()
    controller.abort()

    await expect(getJson(employeesUrl(), controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
})
