import type { IsoDate } from './dates'

/** One crew member of a schedule entry, resolved through the employee catalog. */
export interface CrewMemberEntry {
  /** `employeesId`. */
  id: number
  /** "First Last", or "Employee #<id>" when the employee is not in the catalog. */
  name: string
  /** The catalog title, or `null` when the employee is not in the catalog. */
  title: string | null
  isSupervisor: boolean
}

/** One schedule entry, resolved through the job and employee catalogs. */
export interface JobEntry {
  /** `jobSchedulesId`: unique per entry, used by the `entry` URL parameter. */
  id: number
  date: IsoDate
  jobsId: number
  /** The job number shown to users, or "#<jobsId>" for an unknown job. */
  number: string
  /** The job name, or "Unknown job". */
  name: string
  /** May be empty (unknown job, or a job without an address). */
  address: string
  type: string
  /** Raw `HH:mm:ss`; format it for display with `formatTime`. */
  startTime: string
  comment: string
  /** Supervisors first, then by name. */
  crew: CrewMemberEntry[]
  isUnknownJob: boolean
}

/** One absence, resolved through the employee catalog. */
export interface AbsenceEntry {
  id: number
  employeeId: number
  /** "First Last", or "Employee #<id>" when the employee is not in the catalog. */
  employeeName: string
  /** e.g. "Off". */
  type: string
  comment: string
}

/** One calendar day of the displayed week. */
export interface Day {
  date: IsoDate
  /**
   * Whether the office has published this date. An unpublished day always has empty `jobs` and
   * `absences` (set by `buildWeek`, the single publication gate; design.md Decision 2).
   */
  isPublished: boolean
  /** Ordered by start time, then job number. */
  jobs: JobEntry[]
  /** Ordered by employee name. */
  absences: AbsenceEntry[]
}

/**
 * The notice an unpublished day shows in place of its jobs and absences, in every layout, mode and
 * filter (design.md Decision 3). One constant for the day organisms, the playground and the tests.
 */
export const UNPUBLISHED_DAY_MESSAGE = 'Schedule not published yet'

/** "My week" or "Everyone" (design.md Decision 9). */
export type Mode = 'mine' | 'everyone'

/**
 * The phone day view's crew view, set by the "All names" switch (change
 * day-view-all-names-and-comments, design.md Decision 4): `all` shows the address and every crew
 * member's name and title on each card, `summary` the one-line crew summary ("+N").
 */
export type CrewView = 'all' | 'summary'

/** The device's chosen employee, or that the user continued without choosing (design.md Decision 9). */
export type Identity = { employeeId: number } | { skipped: true }

/** The active search filter, from the `job` or `employee` URL parameter. */
export interface SearchFilter {
  type: 'job' | 'employee'
  id: number
}
