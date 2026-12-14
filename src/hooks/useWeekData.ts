import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { absencesQuery, employeesQuery, jobsQuery, schedulesQuery } from '../api/queries'
import { buildWeek, indexEmployees, indexJobs } from '../lib/buildWeek'
import { addWeeks, weekRange, type IsoDate } from '../lib/dates'
import type { Day } from '../lib/schedule'

export interface WeekData {
  /** The seven joined days, once schedules, absences and both catalogs have data. */
  days: Day[] | undefined
  /** True while some data is still missing and no query has failed without data. */
  isLoading: boolean
  /**
   * The first error of a query that has no data. A catalog restored from the device whose
   * background refresh fails is not an error: its stored data keeps being used.
   */
  error: Error | null
  /** Refetches the queries that are in error (the "Retry" action). */
  refetch: () => void
}

/**
 * Loads and joins the data of the week (Sunday to Saturday) that contains `weekStart`.
 * A week that is not cached yet reports `isLoading` (no placeholder data from another week).
 * Once the week's schedules and absences have loaded, the previous and next weeks are prefetched.
 */
export function useWeekData(weekStart: IsoDate): WeekData {
  const queryClient = useQueryClient()
  const range = weekRange(weekStart)
  const { from, to } = range

  const [schedules, absences, jobs, employees] = useQueries({
    queries: [schedulesQuery(range), absencesQuery(range), jobsQuery(), employeesQuery()],
  })

  const jobsById = useMemo(() => (jobs.data ? indexJobs(jobs.data) : undefined), [jobs.data])
  const employeesById = useMemo(
    () => (employees.data ? indexEmployees(employees.data) : undefined),
    [employees.data],
  )

  const days = useMemo(() => {
    if (!schedules.data || !absences.data || !jobsById || !employeesById) {
      return undefined
    }
    return buildWeek(schedules.data, absences.data, jobsById, employeesById, from)
  }, [schedules.data, absences.data, jobsById, employeesById, from])

  const results = [schedules, absences, jobs, employees]
  const error = results.find((result) => result.error && result.data === undefined)?.error ?? null
  const isLoading = error === null && results.some((result) => result.data === undefined)

  const currentWeekLoaded = schedules.isSuccess && absences.isSuccess
  useEffect(() => {
    if (!currentWeekLoaded) {
      return
    }
    for (const offset of [-1, 1]) {
      const neighbour = weekRange(addWeeks(from, offset))
      void queryClient.prefetchQuery(schedulesQuery(neighbour))
      void queryClient.prefetchQuery(absencesQuery(neighbour))
    }
  }, [currentWeekLoaded, from, queryClient])

  const schedulesFailed = schedules.isError
  const absencesFailed = absences.isError
  const jobsFailed = jobs.isError
  const employeesFailed = employees.isError
  const refetch = useCallback(() => {
    const failedKeys = [
      schedulesFailed && schedulesQuery({ from, to }).queryKey,
      absencesFailed && absencesQuery({ from, to }).queryKey,
      jobsFailed && jobsQuery().queryKey,
      employeesFailed && employeesQuery().queryKey,
    ]
    for (const queryKey of failedKeys) {
      if (queryKey) {
        void queryClient.refetchQueries({ queryKey, exact: true })
      }
    }
  }, [queryClient, from, to, schedulesFailed, absencesFailed, jobsFailed, employeesFailed])

  return { days, isLoading, error, refetch }
}
