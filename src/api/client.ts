import { config } from '../config'
import type { DateRange } from '../lib/dates'
import type { AbsenceResponse, Employee, Job, PublishedDayResponse, ScheduleResponse } from './types'

/** Thrown by `getJson` when the server answers with a non-2xx status. */
export class ApiError extends Error {
  readonly status: number
  readonly url: string

  constructor(status: number, url: string) {
    super(`Request to ${url} failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.url = url
  }
}

/**
 * Performs a read-only GET request and parses the JSON body.
 * Network failures reject with the browser's error; non-OK responses reject with `ApiError`.
 */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) {
    throw new ApiError(response.status, url)
  }
  return (await response.json()) as T
}

const JOB_MANAGEMENT_PATH = '/api/v2/job-management'

function rangeQuery(range: DateRange): string {
  return new URLSearchParams({ from: range.from, to: range.to }).toString()
}

/** Pure: URL of the schedules in an inclusive date range. */
export function schedulesUrl(range: DateRange): string {
  return `${config.jobManagementUrl}${JOB_MANAGEMENT_PATH}/schedules?${rangeQuery(range)}`
}

/** Pure: URL of the absences in an inclusive date range. */
export function absencesUrl(range: DateRange): string {
  return `${config.jobManagementUrl}${JOB_MANAGEMENT_PATH}/absences?${rangeQuery(range)}`
}

/** Pure: URL of the published days in an inclusive date range. */
export function publishedDaysUrl(range: DateRange): string {
  return `${config.jobManagementUrl}${JOB_MANAGEMENT_PATH}/published-days?${rangeQuery(range)}`
}

/** Pure: URL of the job catalog. */
export function jobsUrl(): string {
  return `${config.gatewayUrl}/api/v1/job`
}

/** Pure: URL of the employee catalog. */
export function employeesUrl(): string {
  return `${config.gatewayUrl}/api/v1/employee`
}

export function fetchSchedules(range: DateRange, signal?: AbortSignal): Promise<ScheduleResponse[]> {
  return getJson<ScheduleResponse[]>(schedulesUrl(range), signal)
}

export function fetchAbsences(range: DateRange, signal?: AbortSignal): Promise<AbsenceResponse[]> {
  return getJson<AbsenceResponse[]>(absencesUrl(range), signal)
}

export function fetchPublishedDays(range: DateRange, signal?: AbortSignal): Promise<PublishedDayResponse[]> {
  return getJson<PublishedDayResponse[]>(publishedDaysUrl(range), signal)
}

export function fetchJobs(signal?: AbortSignal): Promise<Job[]> {
  return getJson<Job[]>(jobsUrl(), signal)
}

export function fetchEmployees(signal?: AbortSignal): Promise<Employee[]> {
  return getJson<Employee[]>(employeesUrl(), signal)
}
