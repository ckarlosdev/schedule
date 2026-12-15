import type { IsoDate } from '../lib/dates'
import type { AbsenceEntry, CrewMemberEntry, Day, JobEntry } from '../lib/schedule'

/**
 * Small inline builders for the resolved schedule model (`src/lib/schedule.ts`), used by the
 * organism tests. Each test spells out only the fields its scenario is about.
 */

export function crew(
  id: number,
  name: string,
  overrides: Partial<Omit<CrewMemberEntry, 'id' | 'name'>> = {},
): CrewMemberEntry {
  return { id, name, title: 'Laborer', isSupervisor: false, ...overrides }
}

export function makeEntry(overrides: Partial<JobEntry> & Pick<JobEntry, 'id'>): JobEntry {
  return {
    date: '2026-11-30',
    jobsId: overrides.id,
    number: String(overrides.id),
    name: `Job ${overrides.id}`,
    address: '100 Main St, Springfield',
    type: 'Residential',
    startTime: '07:00:00',
    comment: '',
    crew: [],
    isUnknownJob: false,
    ...overrides,
  }
}

export function makeAbsenceEntry(
  overrides: Partial<AbsenceEntry> & Pick<AbsenceEntry, 'id' | 'employeeId' | 'employeeName'>,
): AbsenceEntry {
  return { type: 'Off', comment: '', ...overrides }
}

/** A published day (the common case); see `makeUnpublishedDay` for the other one. */
export function makeDay(date: IsoDate, jobs: JobEntry[] = [], absences: AbsenceEntry[] = []): Day {
  return { date, isPublished: true, jobs, absences }
}

/** An unpublished day, as `buildWeek` returns it: no jobs and no absences (design.md Decision 2). */
export function makeUnpublishedDay(date: IsoDate): Day {
  return { date, isPublished: false, jobs: [], absences: [] }
}

/** A five-person crew, supervisor first, as buildWeek sorts it. */
export const BIG_CREW: CrewMemberEntry[] = [
  crew(1, 'Austin Brandt', { title: 'Foreman', isSupervisor: true }),
  crew(2, 'Ben Tran', { title: 'Carpenter' }),
  crew(3, 'Cara Mendez'),
  crew(4, 'Dan Kim'),
  crew(5, 'Eva Lopez'),
]

/** Job 2402 on Monday, Nov 30, 2026 at 8:30 AM with the five-person crew and a comment. */
export const JOB_2402 = makeEntry({
  id: 101,
  jobsId: 402,
  number: '2402',
  name: 'Henderson Remodel',
  address: '1200 Oak St, Springfield, IL',
  date: '2026-11-30',
  startTime: '08:30:00',
  comment: 'Bring the tile saw.',
  crew: BIG_CREW,
})

/** Job 2415 on Monday, Nov 30, 2026 at 1:00 PM with a two-person crew. */
export const JOB_2415 = makeEntry({
  id: 102,
  jobsId: 415,
  number: '2415',
  name: 'Lakeside Deck',
  address: '7 Lake Rd, Springfield, IL',
  date: '2026-11-30',
  startTime: '13:00:00',
  crew: [crew(6, 'Frank Ortiz', { title: 'Foreman', isSupervisor: true }), crew(7, 'Gina Park')],
})

export const MONDAY_ABSENCES: AbsenceEntry[] = [
  makeAbsenceEntry({ id: 201, employeeId: 8, employeeName: 'Hank Lee', type: 'Vacation', comment: 'Back on Thursday' }),
  makeAbsenceEntry({ id: 202, employeeId: 9, employeeName: 'Ivy Moss', type: 'Sick', comment: '' }),
]

/** Monday, Nov 30, 2026: jobs 2402 and 2415 and two absences (schedule-browsing scenarios). */
export const MONDAY = makeDay('2026-11-30', [JOB_2402, JOB_2415], MONDAY_ABSENCES)

/** The week of Sun Nov 29 - Sat Dec 5, 2026, with data only on Monday. */
export const WEEK: Day[] = [
  makeDay('2026-11-29'),
  MONDAY,
  makeDay('2026-12-01'),
  makeDay('2026-12-02'),
  makeDay('2026-12-03'),
  makeDay('2026-12-04'),
  makeDay('2026-12-05'),
]

export const WEEK_DAY_NAMES = [
  'Sunday, November 29',
  'Monday, November 30',
  'Tuesday, December 1',
  'Wednesday, December 2',
  'Thursday, December 3',
  'Friday, December 4',
  'Saturday, December 5',
]
