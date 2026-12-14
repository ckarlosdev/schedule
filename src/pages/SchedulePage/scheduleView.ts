import type { Employee, Job } from '../../api/types'
import { selectDays } from '../../lib/filters'
import type { Day, Identity, JobEntry, Mode, SearchFilter } from '../../lib/schedule'

/**
 * Pure view derivations of `SchedulePage`: everything the page computes from the loaded week, the
 * device preferences and the URL before handing it to the header and the schedule layouts.
 */

export interface ScheduleViewInput {
  /** The joined week, or undefined while it loads or after an error. */
  days: readonly Day[] | undefined
  mode: Mode
  identity: Identity | null
  /** The chosen employee's catalog record, or null. */
  employee: Employee | null
  searchFilter: SearchFilter | null
  /** The `entry` URL parameter (`jobSchedulesId`), format-checked only. */
  entryId: number | null
  jobs: readonly Job[]
  employees: readonly Employee[]
}

export interface ScheduleView {
  /** The days to display after the search filter or "My week" (always seven once loaded). */
  visibleDays: Day[] | undefined
  /**
   * The open schedule entry, looked up in the unfiltered week so a shared link opens even when the
   * recipient's mode or filter hides that job. Undefined when no entry is open or it is not in the
   * displayed week (the parameter is then ignored, with no error).
   */
  openEntry: JobEntry | undefined
  /** Shown on days without jobs. */
  emptyMessage: string
  /** "My week": a day with an absence but no jobs shows the absence instead of the empty message. */
  hideEmptyWithAbsences: boolean
  /** The employee highlighted in crews, chips and absences. */
  highlightEmployeeId: number | null
  /** Whether the highlighted employee is the chosen one, so names are marked " (you)". */
  highlightIsSelf: boolean
  /** The chosen employee's "First Last" for the identity menu, or null. */
  employeeName: string | null
  /** The filter chip's label ("Job 2402" or an employee's name), or null without a filter. */
  filterLabel: string | null
}

/** "First Last", as buildWeek names crew members. */
function fullName(employee: Employee): string {
  return `${employee.firstName} ${employee.lastName}`.trim()
}

/** The schedule entry with that `jobSchedulesId` in the week, or undefined. */
export function findEntry(days: readonly Day[] | undefined, entryId: number | null): JobEntry | undefined {
  if (!days || entryId === null) {
    return undefined
  }
  for (const day of days) {
    const entry = day.jobs.find((job) => job.id === entryId)
    if (entry) {
      return entry
    }
  }
  return undefined
}

/**
 * Label of the active search filter: "Job 2402" for a job, the full name for an employee. An ID
 * missing from the catalog (or a catalog not loaded yet) reads "Job #157" / "Employee #33".
 */
export function filterLabelOf(
  searchFilter: SearchFilter | null,
  jobs: readonly Job[],
  employees: readonly Employee[],
): string | null {
  if (!searchFilter) {
    return null
  }
  if (searchFilter.type === 'job') {
    const job = jobs.find((candidate) => candidate.jobsId === searchFilter.id)
    return job ? `Job ${job.number}` : `Job #${searchFilter.id}`
  }
  const employee = employees.find((candidate) => candidate.employeesId === searchFilter.id)
  return employee ? fullName(employee) : `Employee #${searchFilter.id}`
}

/** "My week": the chosen employee's own schedule, without a search filter. */
export function isMyWeek(mode: Mode, identity: Identity | null, searchFilter: SearchFilter | null): boolean {
  return searchFilter === null && mode === 'mine' && identity !== null && 'employeeId' in identity
}

/**
 * "Not scheduled" for the chosen employee's own empty days ("My week" without a search filter),
 * otherwise "No jobs" (the full schedule, or a job or employee filter).
 */
export function emptyMessageOf(mode: Mode, identity: Identity | null, searchFilter: SearchFilter | null): string {
  return isMyWeek(mode, identity, searchFilter) ? 'Not scheduled' : 'No jobs'
}

/**
 * The employee to highlight: the employee filter's, otherwise the chosen employee (in either mode,
 * and under a job filter). Null when neither applies.
 */
export function highlightOf(searchFilter: SearchFilter | null, employee: Employee | null): number | null {
  if (searchFilter?.type === 'employee') {
    return searchFilter.id
  }
  return employee?.employeesId ?? null
}

/**
 * Whether the highlighted employee is the chosen employee ("you"). False under an employee filter
 * for someone else, and when nothing is highlighted.
 */
export function highlightIsSelfOf(highlightEmployeeId: number | null, employee: Employee | null): boolean {
  return highlightEmployeeId !== null && employee !== null && highlightEmployeeId === employee.employeesId
}

/** Pure: derives the page's view from its inputs (see `ScheduleView`). */
export function scheduleView({
  days,
  mode,
  identity,
  employee,
  searchFilter,
  entryId,
  jobs,
  employees,
}: ScheduleViewInput): ScheduleView {
  const highlightEmployeeId = highlightOf(searchFilter, employee)
  return {
    visibleDays: days ? selectDays(days, { mode, identity, searchFilter }) : undefined,
    openEntry: findEntry(days, entryId),
    emptyMessage: emptyMessageOf(mode, identity, searchFilter),
    hideEmptyWithAbsences: isMyWeek(mode, identity, searchFilter),
    highlightEmployeeId,
    highlightIsSelf: highlightIsSelfOf(highlightEmployeeId, employee),
    employeeName: employee ? fullName(employee) : null,
    filterLabel: filterLabelOf(searchFilter, jobs, employees),
  }
}
