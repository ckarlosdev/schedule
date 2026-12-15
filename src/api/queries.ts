import { queryOptions } from '@tanstack/react-query'
import type { DateRange } from '../lib/dates'
import { fetchAbsences, fetchEmployees, fetchJobs, fetchPublishedDays, fetchSchedules } from './client'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/** How long a persisted catalog is trusted on the device (design.md Decision 3). */
export const CATALOG_MAX_AGE = 7 * DAY

/** Catalog keys start with 'catalog'; only those are persisted (see `shouldDehydrateQuery`). */
export const CATALOG_KEY_PREFIX = 'catalog'

export const queryKeys = {
  jobs: () => [CATALOG_KEY_PREFIX, 'jobs'] as const,
  employees: () => [CATALOG_KEY_PREFIX, 'employees'] as const,
  schedules: (range: DateRange) => ['schedules', range.from, range.to] as const,
  absences: (range: DateRange) => ['absences', range.from, range.to] as const,
  publishedDays: (range: DateRange) => ['publishedDays', range.from, range.to] as const,
}

const CATALOG_STALE_TIME = HOUR
const RANGE_STALE_TIME = 60 * 1000

/** Job catalog: fresh for 1 h; kept in memory as long as it may live on the device. */
export function jobsQuery() {
  return queryOptions({
    queryKey: queryKeys.jobs(),
    queryFn: ({ signal }) => fetchJobs(signal),
    staleTime: CATALOG_STALE_TIME,
    gcTime: CATALOG_MAX_AGE,
  })
}

/** Employee catalog: fresh for 1 h; kept in memory as long as it may live on the device. */
export function employeesQuery() {
  return queryOptions({
    queryKey: queryKeys.employees(),
    queryFn: ({ signal }) => fetchEmployees(signal),
    staleTime: CATALOG_STALE_TIME,
    gcTime: CATALOG_MAX_AGE,
  })
}

/** Schedules of one inclusive range (a whole week in practice); fresh for 60 s, memory only. */
export function schedulesQuery(range: DateRange) {
  return queryOptions({
    queryKey: queryKeys.schedules(range),
    queryFn: ({ signal }) => fetchSchedules(range, signal),
    staleTime: RANGE_STALE_TIME,
  })
}

/** Absences of one inclusive range (a whole week in practice); fresh for 60 s, memory only. */
export function absencesQuery(range: DateRange) {
  return queryOptions({
    queryKey: queryKeys.absences(range),
    queryFn: ({ signal }) => fetchAbsences(range, signal),
    staleTime: RANGE_STALE_TIME,
  })
}

/**
 * Published days of one inclusive range (a whole week in practice); fresh for 60 s, memory only
 * (its key is not a catalog key, so it is never persisted).
 */
export function publishedDaysQuery(range: DateRange) {
  return queryOptions({
    queryKey: queryKeys.publishedDays(range),
    queryFn: ({ signal }) => fetchPublishedDays(range, signal),
    staleTime: RANGE_STALE_TIME,
  })
}
