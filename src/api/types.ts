/**
 * Response shapes of the five read-only endpoints, exactly as observed on the running services.
 * Dates are `YYYY-MM-DD` strings and times are `HH:mm:ss` strings; they are never parsed here.
 */

/** `GET {jobManagementUrl}/api/v2/job-management/schedules?from&to` item. */
export interface ScheduleResponse {
  /** Calendar date, `YYYY-MM-DD`. */
  date: string
  jobSchedulesId: number
  jobsId: number
  /** Local start time, `HH:mm:ss`. */
  startTime: string
  /** Observed as a string (possibly empty), but typed null-safe. */
  scheduleComment: string | null
  employeesIds: number[]
  created_at: string
  updated_at: string
}

/** `GET {jobManagementUrl}/api/v2/job-management/absences?from&to` item. */
export interface AbsenceResponse {
  id: number
  employeesId: number
  /** Calendar date, `YYYY-MM-DD`. */
  date: string
  /** Free text such as "Off"; the full list of values is not fixed (design.md, Open Questions). */
  absenceType: string
  /** Observed as a string (possibly empty), but typed null-safe. */
  absenceComment: string | null
}

/**
 * `GET {jobManagementUrl}/api/v2/job-management/published-days?from&to` item: one date the office
 * has published. Only published dates may show schedules and absences (design.md Decision 2).
 */
export interface PublishedDayResponse {
  /** Calendar date, `YYYY-MM-DD`. */
  date: string
  /** When the day was published, ISO date-time. Not displayed. */
  publishedAt: string
  /** Who published the day (e.g. "SYSTEM_FALLBACK"). Not displayed. */
  publishedBy: string
}

/** `GET {gatewayUrl}/api/v1/job` item. */
export interface Job {
  jobsId: number
  /** The job number shown to users, e.g. "2402". Never show `jobsId` instead. */
  number: string
  type: string
  name: string
  /** May be an empty string. */
  address: string
  contractor: string
  contact: string
  status: string
  user: string
}

/**
 * Employment status values observed in the catalog. The response is not validated at runtime,
 * so an unexpected value passes through untouched; code must not assume exhaustiveness.
 */
export type EmployeeStatus = 'Active' | 'Terminated'

/**
 * Title values observed in the catalog. Like `EmployeeStatus`, this documents the observed values
 * and is not validated at runtime.
 */
export type EmployeeTitle = 'Labor' | 'Supervisor' | 'Driver' | 'Shop' | 'Office' | 'Operator'

/** `GET {gatewayUrl}/api/v1/employee` item. */
export interface Employee {
  employeesId: number
  /** The employing company (e.g. "HM Brandt LLC"), not the person's legal name. */
  legalName: string
  employeeNumber: string
  firstName: string
  lastName: string
  status: EmployeeStatus
  title: EmployeeTitle
  user: string
}
