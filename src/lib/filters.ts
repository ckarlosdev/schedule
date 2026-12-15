import type { Day, Identity, Mode, SearchFilter } from './schedule'

/**
 * Pure: keeps the jobs whose crew includes the employee, and only that employee's absences.
 * The day is copied with a spread, so `isPublished` and any other day field survive.
 */
export function filterByEmployee(days: readonly Day[], employeeId: number): Day[] {
  return days.map((day) => ({
    ...day,
    jobs: day.jobs.filter((job) => job.crew.some((member) => member.id === employeeId)),
    absences: day.absences.filter((absence) => absence.employeeId === employeeId),
  }))
}

/**
 * Pure: keeps only the entries of one job (by `jobsId`) and hides every absence.
 * The day is copied with a spread, so `isPublished` and any other day field survive.
 */
export function filterByJob(days: readonly Day[], jobsId: number): Day[] {
  return days.map((day) => ({
    ...day,
    jobs: day.jobs.filter((job) => job.jobsId === jobsId),
    absences: [],
  }))
}

export interface SelectDaysOptions {
  mode: Mode
  identity: Identity | null
  searchFilter: SearchFilter | null
}

/**
 * Pure: the days to display. Precedence: an active search filter, then "My week" (only when an
 * employee is chosen), then the full week. Always returns the same number of days it receives.
 */
export function selectDays(days: readonly Day[], { mode, identity, searchFilter }: SelectDaysOptions): Day[] {
  if (searchFilter) {
    return searchFilter.type === 'job'
      ? filterByJob(days, searchFilter.id)
      : filterByEmployee(days, searchFilter.id)
  }
  if (mode === 'mine' && identity && 'employeeId' in identity) {
    return filterByEmployee(days, identity.employeeId)
  }
  return [...days]
}
