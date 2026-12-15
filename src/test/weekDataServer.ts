import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import type { AbsenceResponse, Employee, Job, PublishedDayResponse, ScheduleResponse } from '../api/types'
import { absencesUrl, employeesUrl, jobsUrl, publishedDaysUrl, schedulesUrl } from '../api/client'
import { addDays, type IsoDate } from '../lib/dates'
import { makeAbsence, makeEmployee, makeJob, makePublishedDay, makeSchedule } from './factories'

/**
 * Inline MSW handlers for the five endpoints, used by the `useWeekData` tests. Every request is
 * recorded, and the range endpoints honor `from`/`to` inclusively (400 when a bound is missing),
 * like the real Job Management API.
 */

export type Endpoint = 'schedules' | 'absences' | 'publishedDays' | 'jobs' | 'employees'

export interface RecordedRequest {
  endpoint: Endpoint
  method: string
  from: string | null
  to: string | null
}

export interface WeekDataset {
  jobs: Job[]
  employees: Employee[]
  schedules: ScheduleResponse[]
  absences: AbsenceResponse[]
  publishedDays: PublishedDayResponse[]
}

/** One published day per date from `from` to `to`, both inclusive. */
export function publishedDaysBetween(from: IsoDate, to: IsoDate): PublishedDayResponse[] {
  const days: PublishedDayResponse[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.push(makePublishedDay(date))
  }
  return days
}

/**
 * Weeks of Nov 22, Nov 29 and Dec 6, 2026, plus one record far away (Jan 2027). Every date from
 * Nov 1, 2026 to Feb 28, 2027 is published, so these tests see every record unless a test says
 * otherwise.
 */
export function sampleDataset(): WeekDataset {
  return {
    jobs: [
      makeJob({ jobsId: 157, number: '2559', name: 'Smith Residence', address: '12 Oak Ave' }),
      makeJob({ jobsId: 402, number: '2402', name: 'Oak Plaza', address: '40 Plaza Rd' }),
    ],
    employees: [
      makeEmployee({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt', title: 'Supervisor' }),
      makeEmployee({ employeesId: 34, firstName: 'Maria', lastName: 'Lopez', title: 'Labor' }),
    ],
    schedules: [
      makeSchedule({ jobSchedulesId: 3, jobsId: 402, date: '2026-11-24', employeesIds: [34] }),
      makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: '2026-11-30', startTime: '08:30:00', employeesIds: [34, 33] }),
      makeSchedule({ jobSchedulesId: 2, jobsId: 402, date: '2026-11-30', startTime: '07:00:00', employeesIds: [34] }),
      makeSchedule({ jobSchedulesId: 5, jobsId: 999, date: '2026-12-02', employeesIds: [77] }),
      makeSchedule({ jobSchedulesId: 4, jobsId: 157, date: '2026-12-07', employeesIds: [33] }),
      makeSchedule({ jobSchedulesId: 6, jobsId: 157, date: '2027-01-05', employeesIds: [33] }),
    ],
    absences: [
      makeAbsence({ id: 1, employeesId: 33, date: '2026-12-03', absenceType: 'Off', absenceComment: 'Doctor' }),
      makeAbsence({ id: 2, employeesId: 34, date: '2026-12-08', absenceType: 'Sick' }),
    ],
    publishedDays: publishedDaysBetween('2026-11-01', '2027-02-28'),
  }
}

/** A promise the test opens by hand, to hold a response until it decides. */
export interface Gate {
  promise: Promise<void>
  open: () => void
}

export function createGate(): Gate {
  let open: () => void = () => {}
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  return { promise, open }
}

function endpointBase(url: string): string {
  return url.split('?')[0] ?? url
}

/** Base URLs (no query string) of the five endpoints, from the app's own URL builders. */
export const ENDPOINT_URLS: Record<Endpoint, string> = {
  schedules: endpointBase(schedulesUrl({ from: '2000-01-01', to: '2000-01-01' })),
  absences: endpointBase(absencesUrl({ from: '2000-01-01', to: '2000-01-01' })),
  publishedDays: endpointBase(publishedDaysUrl({ from: '2000-01-01', to: '2000-01-01' })),
  jobs: jobsUrl(),
  employees: employeesUrl(),
}

function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to
}

/**
 * Builds handlers that record each request into `requests` and answer from `dataset`.
 * `overrides` replaces the resolver of one endpoint (after recording), e.g. to fail or delay.
 */
export function weekDataHandlers(
  dataset: WeekDataset,
  requests: RecordedRequest[],
  overrides: Partial<Record<Endpoint, HttpResponseResolver>> = {},
) {
  const record = (endpoint: Endpoint, request: Request) => {
    const url = new URL(request.url)
    requests.push({
      endpoint,
      method: request.method,
      from: url.searchParams.get('from'),
      to: url.searchParams.get('to'),
    })
  }

  const ranged = <T extends { date: string }>(endpoint: Endpoint, records: () => T[]) =>
    http.all(ENDPOINT_URLS[endpoint], (info) => {
      record(endpoint, info.request)
      const override = overrides[endpoint]
      if (override) {
        return override(info)
      }
      const url = new URL(info.request.url)
      const from = url.searchParams.get('from')
      const to = url.searchParams.get('to')
      if (!from || !to) {
        return HttpResponse.json({ message: 'from and to are required' }, { status: 400 })
      }
      return HttpResponse.json(records().filter((item) => inRange(item.date, from, to)))
    })

  const catalog = <T,>(endpoint: Endpoint, records: () => T[]) =>
    http.all(ENDPOINT_URLS[endpoint], (info) => {
      record(endpoint, info.request)
      const override = overrides[endpoint]
      if (override) {
        return override(info)
      }
      return HttpResponse.json(records() as never)
    })

  return [
    ranged('schedules', () => dataset.schedules),
    ranged('absences', () => dataset.absences),
    ranged('publishedDays', () => dataset.publishedDays),
    catalog('jobs', () => dataset.jobs),
    catalog('employees', () => dataset.employees),
  ]
}

/** "from..to" of each recorded request to `endpoint`, in request order. */
export function requestedRanges(requests: readonly RecordedRequest[], endpoint: Endpoint): string[] {
  return requests.filter((request) => request.endpoint === endpoint).map((request) => `${request.from}..${request.to}`)
}

export function countRequests(requests: readonly RecordedRequest[], endpoint: Endpoint): number {
  return requests.filter((request) => request.endpoint === endpoint).length
}
