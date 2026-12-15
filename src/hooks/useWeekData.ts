import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { absencesQuery, employeesQuery, jobsQuery, publishedDaysQuery, schedulesQuery } from '../api/queries'
import { buildWeek, indexEmployees, indexJobs } from '../lib/buildWeek'
import { addWeeks, weekRange, type IsoDate } from '../lib/dates'
import type { Day } from '../lib/schedule'

export interface WeekData {
  /**
   * The seven joined days, once schedules, absences, published days and both catalogs have data.
   * Unpublished days are empty (`isPublished: false`); see `buildWeek`.
   */
  days: Day[] | undefined
  /** True while some data is still missing and no query has failed without data. */
  isLoading: boolean
  /**
   * The first error of a query that has no data. A catalog restored from the device whose
   * background refresh fails is not an error: its stored data keeps being used.
   */
  error: Error | null
  /**
   * Refetches the queries that are in error (the "Retry" action). A failed published-days request
   * is an error like any other: the week is never shown without it (fail closed).
   */
  refetch: () => void
}

/**
 * Loads and joins the data of the week (Sunday to Saturday) that contains `weekStart`: its
 * schedules, absences and published days, plus both catalogs. Only published days carry data.
 * A week that is not cached yet reports `isLoading` (no placeholder data from another week).
 * Once the week's schedules, absences and published days have loaded, the same three queries of
 * the previous and next weeks are prefetched.
 */
export function useWeekData(weekStart: IsoDate): WeekData {
  const queryClient = useQueryClient()
  const range = weekRange(weekStart)
  const { from, to } = range

  const [schedules, absences, publishedDays, jobs, employees] = useQueries({
    queries: [
      schedulesQuery(range),
      absencesQuery(range),
      publishedDaysQuery(range),
      jobsQuery(),
      employeesQuery(),
    ],
  })

  const jobsById = useMemo(() => (jobs.data ? indexJobs(jobs.data) : undefined), [jobs.data])
  const employeesById = useMemo(
    () => (employees.data ? indexEmployees(employees.data) : undefined),
    [employees.data],
  )
  const publishedDates = useMemo(
    () => (publishedDays.data ? new Set(publishedDays.data.map((day) => day.date)) : undefined),
    [publishedDays.data],
  )

  const days = useMemo(() => {
    if (!schedules.data || !absences.data || !publishedDates || !jobsById || !employeesById) {
      return undefined
    }
    return buildWeek(schedules.data, absences.data, publishedDates, jobsById, employeesById, from)
  }, [schedules.data, absences.data, publishedDates, jobsById, employeesById, from])

  const results = [schedules, absences, publishedDays, jobs, employees]
  const error = results.find((result) => result.error && result.data === undefined)?.error ?? null
  const isLoading = error === null && results.some((result) => result.data === undefined)

  const currentWeekLoaded = schedules.isSuccess && absences.isSuccess && publishedDays.isSuccess
  useEffect(() => {
    if (!currentWeekLoaded) {
      return
    }
    for (const offset of [-1, 1]) {
      const neighbour = weekRange(addWeeks(from, offset))
      void queryClient.prefetchQuery(schedulesQuery(neighbour))
      void queryClient.prefetchQuery(absencesQuery(neighbour))
      void queryClient.prefetchQuery(publishedDaysQuery(neighbour))
    }
  }, [currentWeekLoaded, from, queryClient])

  const schedulesFailed = schedules.isError
  const absencesFailed = absences.isError
  const publishedDaysFailed = publishedDays.isError
  const jobsFailed = jobs.isError
  const employeesFailed = employees.isError
  const refetch = useCallback(() => {
    const failedKeys = [
      schedulesFailed && schedulesQuery({ from, to }).queryKey,
      absencesFailed && absencesQuery({ from, to }).queryKey,
      publishedDaysFailed && publishedDaysQuery({ from, to }).queryKey,
      jobsFailed && jobsQuery().queryKey,
      employeesFailed && employeesQuery().queryKey,
    ]
    for (const queryKey of failedKeys) {
      if (queryKey) {
        void queryClient.refetchQueries({ queryKey, exact: true })
      }
    }
  }, [
    queryClient,
    from,
    to,
    schedulesFailed,
    absencesFailed,
    publishedDaysFailed,
    jobsFailed,
    employeesFailed,
  ])

  return { days, isLoading, error, refetch }
}
