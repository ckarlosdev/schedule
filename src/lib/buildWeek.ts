import type { AbsenceResponse, Employee, Job, ScheduleResponse } from '../api/types'
import { weekDays, type IsoDate } from './dates'
import type { AbsenceEntry, CrewMemberEntry, Day, JobEntry } from './schedule'

export const UNKNOWN_JOB_NAME = 'Unknown job'

export function indexJobs(jobs: readonly Job[]): Map<number, Job> {
  return new Map(jobs.map((job) => [job.jobsId, job]))
}

export function indexEmployees(employees: readonly Employee[]): Map<number, Employee> {
  return new Map(employees.map((employee) => [employee.employeesId, employee]))
}

/** "First Last" for a catalog employee, or "Employee #<id>" when the ID is unknown. */
export function employeeName(employeeId: number, employeesById: ReadonlyMap<number, Employee>): string {
  const employee = employeesById.get(employeeId)
  if (!employee) {
    return `Employee #${employeeId}`
  }
  return `${employee.firstName} ${employee.lastName}`.trim()
}

function toCrewMember(employeeId: number, employeesById: ReadonlyMap<number, Employee>): CrewMemberEntry {
  const title = employeesById.get(employeeId)?.title ?? null
  return {
    id: employeeId,
    name: employeeName(employeeId, employeesById),
    title,
    isSupervisor: title === 'Supervisor',
  }
}

/** Supervisors first, then alphabetically by name. */
function compareCrew(a: CrewMemberEntry, b: CrewMemberEntry): number {
  if (a.isSupervisor !== b.isSupervisor) {
    return a.isSupervisor ? -1 : 1
  }
  return a.name.localeCompare(b.name)
}

/** By start time, then job number (numeric-aware), then entry ID for a stable order. */
function compareJobs(a: JobEntry, b: JobEntry): number {
  return (
    a.startTime.localeCompare(b.startTime) ||
    a.number.localeCompare(b.number, undefined, { numeric: true }) ||
    a.id - b.id
  )
}

function compareAbsences(a: AbsenceEntry, b: AbsenceEntry): number {
  return a.employeeName.localeCompare(b.employeeName) || a.id - b.id
}

function toJobEntry(
  schedule: ScheduleResponse,
  jobsById: ReadonlyMap<number, Job>,
  employeesById: ReadonlyMap<number, Employee>,
): JobEntry {
  const job = jobsById.get(schedule.jobsId)
  return {
    id: schedule.jobSchedulesId,
    date: schedule.date,
    jobsId: schedule.jobsId,
    number: job ? job.number : `#${schedule.jobsId}`,
    name: job ? job.name : UNKNOWN_JOB_NAME,
    address: job ? job.address : '',
    type: job ? job.type : '',
    startTime: schedule.startTime,
    comment: schedule.scheduleComment ?? '',
    crew: schedule.employeesIds.map((id) => toCrewMember(id, employeesById)).sort(compareCrew),
    isUnknownJob: !job,
  }
}

function toAbsenceEntry(absence: AbsenceResponse, employeesById: ReadonlyMap<number, Employee>): AbsenceEntry {
  return {
    id: absence.id,
    employeeId: absence.employeesId,
    employeeName: employeeName(absence.employeesId, employeesById),
    type: absence.absenceType,
    comment: absence.absenceComment ?? '',
  }
}

/**
 * Pure: joins one week's schedules and absences with the catalogs into seven `Day`s, Sunday to
 * Saturday. Records dated outside the week are ignored. Unknown jobs and employees get fallback
 * labels and are never dropped. Terminated employees are shown like any other.
 *
 * This is the single publication gate (design.md Decision 2): a date that is not in
 * `publishedDates` gets `isPublished: false` and no jobs or absences, and that date's schedules
 * and absences are ignored. Everything downstream (modes, filters, entry lookup) inherits it.
 */
export function buildWeek(
  schedules: readonly ScheduleResponse[],
  absences: readonly AbsenceResponse[],
  publishedDates: ReadonlySet<IsoDate>,
  jobsById: ReadonlyMap<number, Job>,
  employeesById: ReadonlyMap<number, Employee>,
  weekStart: IsoDate,
): Day[] {
  const days = weekDays(weekStart).map(
    (date): Day => ({ date, isPublished: publishedDates.has(date), jobs: [], absences: [] }),
  )
  // Only published days receive records; unpublished and out-of-week dates find no day.
  const daysByDate = new Map(days.filter((day) => day.isPublished).map((day) => [day.date, day]))

  for (const schedule of schedules) {
    daysByDate.get(schedule.date)?.jobs.push(toJobEntry(schedule, jobsById, employeesById))
  }
  for (const absence of absences) {
    daysByDate.get(absence.date)?.absences.push(toAbsenceEntry(absence, employeesById))
  }
  for (const day of days) {
    day.jobs.sort(compareJobs)
    day.absences.sort(compareAbsences)
  }
  return days
}
