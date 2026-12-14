import { useQuery } from '@tanstack/react-query'
import { employeesQuery, jobsQuery } from '../api/queries'
import type { Employee, Job } from '../api/types'

export interface Catalogs {
  /** The job catalog, or an empty list until it has data. */
  jobs: readonly Job[]
  /** The employee catalog (every status), or an empty list until it has data. */
  employees: readonly Employee[]
  /** True once the employee catalog has data (fetched, or restored from the device cache). */
  hasEmployees: boolean
}

// Shared empty lists, so a page that memoizes on the catalogs does not recompute while loading.
const NO_JOBS: readonly Job[] = []
const NO_EMPLOYEES: readonly Employee[] = []

/**
 * The job and employee catalogs for the header search and the filter label. Same queries (and
 * keys) as `useWeekData` and `useIdentity`, so they share the cache and the device persistence and
 * add no request of their own. Loading and errors are reported by `useWeekData`.
 */
export function useCatalogs(): Catalogs {
  const { data: jobs } = useQuery(jobsQuery())
  const { data: employees } = useQuery(employeesQuery())
  return { jobs: jobs ?? NO_JOBS, employees: employees ?? NO_EMPLOYEES, hasEmployees: employees !== undefined }
}
