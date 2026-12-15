import type {
  AbsenceResponse,
  Employee,
  EmployeeTitle,
  Job,
  PublishedDayResponse,
  ScheduleResponse,
} from '../api/types'
import { addDays, todayIso, weekStartOf, type IsoDate } from '../lib/dates'
import { createRandom, type Random } from './random'

/**
 * Deterministic sample data for mock mode (design.md Decision 12). All names, companies and
 * addresses are fictitious. Dates are relative to `today` and cover three Sunday-Saturday weeks:
 * the previous, the current and the next one.
 */
export interface Fixture {
  jobs: Job[]
  employees: Employee[]
  schedules: ScheduleResponse[]
  absences: AbsenceResponse[]
  /**
   * Every date of the three weeks except next week's Thursday, Friday and Saturday (the
   * publication horizon, design.md Decision 4). Those days still have schedules and absences.
   */
  publishedDays: PublishedDayResponse[]
}

export interface FixtureOptions {
  /** Anchor date, `YYYY-MM-DD`. Defaults to today in the local time zone. */
  today?: IsoDate
  /** PRNG seed. The same seed and the same `today` always give the same fixture. */
  seed?: number
}

export const DEFAULT_FIXTURE_SEED = 42
/** `jobsId` referenced by one schedule but absent from the job catalog. */
export const UNKNOWN_JOB_ID = 9999
/** `employeesId` referenced by one crew but absent from the employee catalog. */
export const UNKNOWN_EMPLOYEE_ID = 9998

/** Days after the next week's Sunday that are left unpublished: Thursday, Friday and Saturday. */
const UNPUBLISHED_NEXT_WEEK_OFFSETS = [11, 12, 13] as const

/** The publisher recorded on every fixture published day. */
const PUBLISHED_BY = 'office'

/** Records that the spec scenarios rely on (see the scripted days below). */
export const FIXTURE_REFS = {
  /** Maria Lopez: current week, job 2402 on Monday, 2415 on Tuesday, "Off" on Thursday, nothing else. */
  myScheduleEmployeeId: 206,
  /** Daniel Smith: the employee that matches "smith". */
  smithEmployeeId: 208,
  /** Rick Mason: terminated, but on a crew in the previous week. */
  terminatedCrewMemberId: 229,
  /** Job 2407 "Smith Residence". */
  smithResidenceJobsId: 107,
  /** Job 2418, the only job with an empty address. */
  emptyAddressJobsId: 118,
  /**
   * The unpublished dates relative to `today` (default: today in the local time zone): next week's
   * Thursday, Friday and Saturday. Each one has schedules and at least one absence.
   */
  unpublishedDates: (today: IsoDate = todayIso()): IsoDate[] =>
    UNPUBLISHED_NEXT_WEEK_OFFSETS.map((offset) => addDays(weekStartOf(today), offset)),
} as const

// ---------------------------------------------------------------------------------------------
// Catalogs
// ---------------------------------------------------------------------------------------------

type JobRow = [jobsId: number, number: string, name: string, type: string, address: string, contractor: string, contact: string, status: string, user: string]

const JOB_ROWS: JobRow[] = [
  [101, '2401', 'Harbor View Condos', 'Commercial', '1200 Harbor View Dr, Springfield', 'Northgate Builders', 'Alice Monroe', 'Active', 'admin'],
  [102, '2402', 'Maple Street Remodel', 'Residential', '418 Maple St, Springfield', 'Bluestone Homes', 'Peter Vance', 'Active', 'admin'],
  [103, '2403', 'Riverside Clinic Expansion', 'Commercial', '75 Riverside Blvd, Springfield', 'Keystone Contracting', 'Nora Patel', 'Active', 'jkeller'],
  [104, '2404', 'Oak Hollow Townhomes', 'New Construction', '3300 Oak Hollow Ln, Springfield', 'Northgate Builders', 'Alice Monroe', 'Active', 'admin'],
  [105, '2405', 'Cedar Park Pavilion', 'Public', '9 Cedar Park Rd, Springfield', 'City of Springfield', 'Owen Baker', 'Active', 'jkeller'],
  [106, '2406', 'Lakeside Warehouse', 'Industrial', '5100 Lakeside Ave, Springfield', 'Ironwood Development', 'Sara Lindqvist', 'Active', 'admin'],
  [107, '2407', 'Smith Residence', 'Residential', '27 Willow Bend Ct, Springfield', 'Homeowner', 'Jordan Smith', 'Active', 'admin'],
  [108, '2408', 'Pine Ridge Elementary', 'Public', '600 Pine Ridge Rd, Springfield', 'Springfield School District', 'Helen Carter', 'On Hold', 'jkeller'],
  [109, '2409', 'Granite Plaza Lobby', 'Commercial', '1 Granite Plaza, Springfield', 'Keystone Contracting', 'Nora Patel', 'Active', 'admin'],
  [110, '2410', 'Westgate Parking Deck', 'Commercial', '2250 Westgate Pkwy, Springfield', 'Ironwood Development', 'Sara Lindqvist', 'Active', 'admin'],
  [111, '2411', 'Willow Creek Bridge Repair', 'Public', 'Willow Creek Rd & 4th St, Springfield', 'County Public Works', 'Martin Reyes', 'Active', 'jkeller'],
  [112, '2412', 'Summit Office Park', 'Commercial', '800 Summit Way, Springfield', 'Bluestone Homes', 'Peter Vance', 'Active', 'admin'],
  [113, '2413', 'Birchwood Duplex', 'Residential', '142 Birchwood Ave, Springfield', 'Homeowner', 'Leah Turner', 'Active', 'admin'],
  [114, '2414', 'Elm Court Retaining Wall', 'Residential', '55 Elm Ct, Springfield', 'Homeowner', 'Chris Dunn', 'Completed', 'jkeller'],
  [115, '2415', 'Northfield Library Annex', 'Public', '310 Northfield Ave, Springfield', 'City of Springfield', 'Owen Baker', 'Active', 'admin'],
  [116, '2416', 'Copper Mill Lofts', 'Residential', '48 Copper Mill Rd, Springfield', 'Northgate Builders', 'Alice Monroe', 'Active', 'admin'],
  [117, '2417', 'Bayfront Seawall', 'Industrial', '4 Bayfront Rd, Springfield', 'County Public Works', 'Martin Reyes', 'Active', 'jkeller'],
  [118, '2418', 'Shop Yard Cleanup', 'Internal', '', 'Brightline Construction', 'Dana Whitaker', 'Active', 'admin'],
  [119, '2419', 'Hillcrest Patio', 'Residential', '901 Hillcrest Dr, Springfield', 'Homeowner', 'Ruth Ellison', 'Active', 'admin'],
  [120, '2420', 'Foxglove Medical Office', 'Commercial', '2600 Foxglove Ln, Springfield', 'Keystone Contracting', 'Nora Patel', 'Active', 'jkeller'],
]

const JOBS: readonly Job[] = JOB_ROWS.map(
  ([jobsId, number, name, type, address, contractor, contact, status, user]) => ({
    jobsId,
    number,
    type,
    name,
    address,
    contractor,
    contact,
    status,
    user,
  }),
)

type EmployeeRow = [employeesId: number, firstName: string, lastName: string, title: EmployeeTitle, status: Employee['status']]

const EMPLOYEE_ROWS: EmployeeRow[] = [
  [201, 'Tamara', 'Wells', 'Supervisor', 'Active'],
  [202, 'Victor', 'Nguyen', 'Supervisor', 'Active'],
  [203, 'Grace', 'Holloway', 'Supervisor', 'Active'],
  [204, 'Luis', 'Ortega', 'Supervisor', 'Active'],
  [205, 'Henry', 'Baxter', 'Supervisor', 'Active'],
  [206, 'Maria', 'Lopez', 'Labor', 'Active'],
  [207, 'Omar', 'Haddad', 'Labor', 'Active'],
  [208, 'Daniel', 'Smith', 'Labor', 'Active'],
  [209, 'Kevin', 'Price', 'Labor', 'Active'],
  [210, 'Aaron', 'Fields', 'Labor', 'Active'],
  [211, 'Jasmine', 'Reed', 'Labor', 'Active'],
  [212, 'Tyler', 'Brooks', 'Labor', 'Active'],
  [213, 'Diego', 'Ramirez', 'Labor', 'Active'],
  [214, 'Samuel', 'Ochoa', 'Labor', 'Active'],
  [215, 'Brianna', 'Cole', 'Labor', 'Active'],
  [216, 'Ethan', 'Marsh', 'Labor', 'Active'],
  [217, 'Noah', 'Fischer', 'Labor', 'Active'],
  [218, 'Carl', 'Jensen', 'Driver', 'Active'],
  [219, 'Rosa', 'Jimenez', 'Driver', 'Active'],
  [220, 'Paul', 'Andersen', 'Driver', 'Active'],
  [221, 'Marco', 'Rossi', 'Operator', 'Active'],
  [222, 'Wes', 'Thornton', 'Operator', 'Active'],
  [223, 'Ivan', 'Petrov', 'Operator', 'Active'],
  [224, 'Lena', 'Kowalski', 'Shop', 'Active'],
  [225, 'Felix', 'Grant', 'Shop', 'Active'],
  [226, 'Dana', 'Whitaker', 'Office', 'Active'],
  [227, 'Priya', 'Shah', 'Office', 'Active'],
  [228, 'Mark', 'Delgado', 'Supervisor', 'Terminated'],
  [229, 'Rick', 'Mason', 'Labor', 'Terminated'],
  [230, 'Tom', 'Becker', 'Driver', 'Terminated'],
]

const EMPLOYEES: readonly Employee[] = EMPLOYEE_ROWS.map(
  ([employeesId, firstName, lastName, title, status], index) => ({
    employeesId,
    legalName: title === 'Office' ? 'Brightline Staffing Inc' : 'Brightline Construction LLC',
    employeeNumber: `E-${1001 + index}`,
    firstName,
    lastName,
    status,
    title,
    user: index % 3 === 0 ? 'jkeller' : 'admin',
  }),
)

const EMPLOYEE_BY_ID = new Map(EMPLOYEES.map((employee) => [employee.employeesId, employee]))

/** Titles that work on job sites; office staff never appear in crews. */
const FIELD_TITLES: ReadonlySet<EmployeeTitle> = new Set(['Supervisor', 'Labor', 'Driver', 'Operator', 'Shop'])

const ACTIVE_EMPLOYEES = EMPLOYEES.filter((employee) => employee.status === 'Active')
const FIELD_EMPLOYEES = ACTIVE_EMPLOYEES.filter((employee) => FIELD_TITLES.has(employee.title))

function isSupervisor(employeesId: number): boolean {
  return EMPLOYEE_BY_ID.get(employeesId)?.title === 'Supervisor'
}

// ---------------------------------------------------------------------------------------------
// Text pools
// ---------------------------------------------------------------------------------------------

const START_TIMES = ['06:30:00', '07:00:00', '07:30:00', '08:00:00', '08:30:00', '09:00:00'] as const

const SHORT_COMMENTS = [
  'Bring the ladder rack.',
  'Gate code 4512.',
  'Client on site at 8 AM.',
  'Load the trailer the night before.',
  'Park on the street, not in the driveway.',
  'Safety meeting at the site trailer first.',
  'Pick up materials at the supply yard on the way.',
  'Finish the punch list items.',
] as const

const LONG_COMMENT = [
  'Concrete pour for the upper deck.',
  'Arrive by 6:15 to set up the pump truck.',
  '- Confirm the rebar inspection sign-off with the site office',
  '- Bring two extra vibrators and the finishing broom',
  '- Keep the east ramp clear for the ready-mix trucks',
  'Call the office if the weather forecast changes before 5 AM.',
].join('\n')

const ABSENCE_TYPES = ['Off', 'Sick', 'Vacation', 'Personal'] as const

const ABSENCE_COMMENTS: Record<(typeof ABSENCE_TYPES)[number], readonly string[]> = {
  Off: ['Personal day', 'Moving to a new apartment'],
  Sick: ['Flu', 'Called in at 6 AM'],
  Vacation: ['Family trip', 'Out of town'],
  Personal: ['Court date', 'Car repair'],
}

// ---------------------------------------------------------------------------------------------
// Scripted days: the cases the specs and the review rely on. Everything else is random.
// ---------------------------------------------------------------------------------------------

interface ScriptedSchedule {
  jobsId: number
  startTime: string
  /** Defaults to a random comment (possibly empty). */
  comment?: string
  /** Total crew size, explicit members included. 0 means no crew. Defaults to random. */
  crewSize?: number
  /** Crew members that must be on this job (may be unknown or terminated IDs). */
  members?: number[]
}

interface ScriptedAbsence {
  employeesId: number
  absenceType: string
  absenceComment: string
}

interface DayScript {
  schedules?: ScriptedSchedule[]
  absences?: ScriptedAbsence[]
  /** Number of random absences to add; defaults to a random count. */
  randomAbsences?: number
}

/** Week offset relative to the current week (-1, 0, 1). */
type WeekOffset = -1 | 0 | 1
/** 1 = Monday ... 6 = Saturday. Sunday (0) is always empty. */
type WorkingWeekday = 1 | 2 | 3 | 4 | 5 | 6

const MARIA = FIXTURE_REFS.myScheduleEmployeeId

const SCRIPT: Partial<Record<`${WeekOffset}:${WorkingWeekday}`, DayScript>> = {
  // Previous week
  '-1:2': {
    schedules: [
      { jobsId: 106, startTime: '07:00:00', comment: '', crewSize: 4, members: [FIXTURE_REFS.terminatedCrewMemberId] },
    ],
  },
  '-1:5': {
    absences: [{ employeesId: 222, absenceType: 'Personal', absenceComment: '' }],
  },

  // Current week
  '0:1': {
    schedules: [
      { jobsId: 102, startTime: '07:00:00', comment: 'Demo the kitchen cabinets. Dumpster arrives at 10 AM.', crewSize: 5, members: [201, MARIA] },
      { jobsId: 115, startTime: '07:00:00', comment: '', crewSize: 4 },
      { jobsId: 110, startTime: '09:00:00' },
    ],
    absences: [
      { employeesId: 209, absenceType: 'Sick', absenceComment: '' },
      { employeesId: 227, absenceType: 'Vacation', absenceComment: 'Family trip' },
    ],
    randomAbsences: 0,
  },
  '0:2': {
    schedules: [
      { jobsId: 115, startTime: '07:30:00', comment: 'Install the shelving brackets in the reading room.', crewSize: 4, members: [202, MARIA] },
      { jobsId: 110, startTime: '08:00:00', comment: LONG_COMMENT },
    ],
  },
  '0:3': {
    schedules: [
      { jobsId: 104, startTime: '06:30:00', comment: 'Framing inspection at 1 PM. Two supervisors on site.', crewSize: 12 },
      { jobsId: FIXTURE_REFS.emptyAddressJobsId, startTime: '08:00:00', comment: 'Sort the scrap metal and sweep the yard.', crewSize: 3 },
    ],
  },
  '0:4': {
    schedules: [
      { jobsId: UNKNOWN_JOB_ID, startTime: '07:00:00', comment: 'Added by phone, details pending.', crewSize: 3 },
      { jobsId: 113, startTime: '08:30:00', comment: '', crewSize: 1 },
    ],
    absences: [{ employeesId: MARIA, absenceType: 'Off', absenceComment: 'Doctor appointment' }],
  },
  '0:5': {
    schedules: [
      { jobsId: 112, startTime: '07:00:00', comment: 'Crew to be confirmed.', crewSize: 0 },
      { jobsId: FIXTURE_REFS.smithResidenceJobsId, startTime: '08:00:00', comment: 'Owner will leave the side gate open.', crewSize: 4, members: [UNKNOWN_EMPLOYEE_ID] },
    ],
  },

  // Next week: a multi-day vacation (Wednesday is published; Thursday and Friday are not)
  '1:3': { absences: [{ employeesId: 207, absenceType: 'Vacation', absenceComment: 'Out of town' }] },
  '1:4': { absences: [{ employeesId: 207, absenceType: 'Vacation', absenceComment: 'Out of town' }] },
  '1:5': { absences: [{ employeesId: 207, absenceType: 'Vacation', absenceComment: 'Out of town' }] },
  // Unpublished Saturday: a guaranteed absence, so the publication gate always has one to hide
  '1:6': { absences: [{ employeesId: 213, absenceType: 'Sick', absenceComment: 'Called in at 6 AM' }] },
}

// ---------------------------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------------------------

interface PlannedSchedule {
  jobsId: number
  startTime: string
  comment: string
  crewSize: number
  members: number[]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** A `YYYY-MM-DDTHH:mm:ss` timestamp on `date` (the observed `created_at` format). */
function timestamp(rng: Random, date: IsoDate): string {
  return `${date}T${pad(rng.int(7, 17))}:${pad(rng.int(0, 59))}:${pad(rng.int(0, 59))}`
}

function randomComment(rng: Random): string {
  return rng.chance(0.4) ? '' : rng.pick(SHORT_COMMENTS)
}

function randomCrewSize(rng: Random): number {
  return rng.chance(0.15) ? rng.int(7, 9) : rng.int(2, 6)
}

function planAbsences(
  rng: Random,
  weekday: WorkingWeekday,
  script: DayScript,
  excluded: ReadonlySet<number>,
): ScriptedAbsence[] {
  const planned = [...(script.absences ?? [])]
  const absent = new Set(planned.map((absence) => absence.employeesId))
  const count = script.randomAbsences ?? (weekday === 6 ? rng.int(0, 1) : rng.int(0, 2))
  const candidates = rng.shuffle(
    ACTIVE_EMPLOYEES.filter((employee) => !excluded.has(employee.employeesId) && !absent.has(employee.employeesId)),
  )
  for (const employee of candidates.slice(0, count)) {
    const absenceType = rng.pick(ABSENCE_TYPES)
    planned.push({
      employeesId: employee.employeesId,
      absenceType,
      absenceComment: rng.chance(0.5) ? rng.pick(ABSENCE_COMMENTS[absenceType]) : '',
    })
  }
  return planned
}

function planSchedules(rng: Random, weekday: WorkingWeekday, script: DayScript): PlannedSchedule[] {
  const scripted = script.schedules ?? []
  const planned: PlannedSchedule[] = scripted.map((entry) => ({
    jobsId: entry.jobsId,
    startTime: entry.startTime,
    comment: entry.comment ?? randomComment(rng),
    crewSize: entry.crewSize ?? randomCrewSize(rng),
    members: entry.members ?? [],
  }))
  const target = weekday === 6 ? rng.int(1, 2) : rng.int(4, 6)
  const used = new Set(planned.map((entry) => entry.jobsId))
  const extraJobs = rng.shuffle(JOBS.filter((job) => !used.has(job.jobsId)))
  for (const job of extraJobs.slice(0, Math.max(0, target - planned.length))) {
    planned.push({
      jobsId: job.jobsId,
      startTime: rng.pick(START_TIMES),
      comment: randomComment(rng),
      crewSize: randomCrewSize(rng),
      members: [],
    })
  }
  return planned
}

/**
 * Fills each planned crew from the pool of available field employees. An employee works on at
 * most one job a day, and every job with `crewSize > 0` gets at least one member while the pool
 * lasts. Crews of 3+ get a supervisor and crews of 10+ get two.
 */
function assignCrews(rng: Random, planned: PlannedSchedule[], available: Employee[]): number[][] {
  const pool = [...available]
  const take = (count: number, wantSupervisor: boolean): number[] => {
    const taken: number[] = []
    for (let index = 0; index < pool.length && taken.length < count; ) {
      const employee = pool[index] as Employee
      if ((employee.title === 'Supervisor') === wantSupervisor) {
        taken.push(employee.employeesId)
        pool.splice(index, 1)
      } else {
        index += 1
      }
    }
    return taken
  }

  return planned.map((entry, position) => {
    if (entry.crewSize === 0) {
      return []
    }
    const laterCrews = planned.slice(position + 1).filter((later) => later.crewSize > 0).length
    const maxExtra = Math.max(0, pool.length - laterCrews)
    let extra = Math.min(Math.max(0, entry.crewSize - entry.members.length), maxExtra)
    if (entry.members.length === 0 && extra === 0 && pool.length > 0) {
      extra = 1
    }
    const total = entry.members.length + extra
    const supervisorsWanted = total >= 10 ? 2 : total >= 3 ? 1 : 0
    const supervisorsPresent = entry.members.filter(isSupervisor).length
    const supervisors = take(Math.min(extra, Math.max(0, supervisorsWanted - supervisorsPresent)), true)
    const others = take(extra - supervisors.length, false)
    const fallback = take(extra - supervisors.length - others.length, true)
    return rng.shuffle([...entry.members, ...supervisors, ...others, ...fallback])
  })
}

/**
 * Every date of the three fixture weeks (Sundays included) except the unpublished ones, each
 * published at 18:00 the evening before. Uses no randomness, so the other records are unchanged.
 */
function planPublishedDays(today: IsoDate): PublishedDayResponse[] {
  const unpublished = new Set(FIXTURE_REFS.unpublishedDates(today))
  const firstDay = addDays(weekStartOf(today), -7)
  return Array.from({ length: 21 }, (_, index) => addDays(firstDay, index))
    .filter((date) => !unpublished.has(date))
    .map((date) => ({
      date,
      publishedAt: `${addDays(date, -1)}T18:00:00`,
      publishedBy: PUBLISHED_BY,
    }))
}

export function createFixture(options: FixtureOptions = {}): Fixture {
  const today = options.today ?? todayIso()
  const rng = createRandom(options.seed ?? DEFAULT_FIXTURE_SEED)
  const currentWeekStart = weekStartOf(today)
  const schedules: ScheduleResponse[] = []
  const absences: AbsenceResponse[] = []
  let nextScheduleId = 5001
  let nextAbsenceId = 801

  const weekOffsets: WeekOffset[] = [-1, 0, 1]
  const weekdays: WorkingWeekday[] = [1, 2, 3, 4, 5, 6]

  for (const weekOffset of weekOffsets) {
    const weekStart = addDays(currentWeekStart, weekOffset * 7)
    // In the current week Maria appears only where the script puts her ("My week" scenario).
    const reserved: ReadonlySet<number> = weekOffset === 0 ? new Set([MARIA]) : new Set()

    for (const weekday of weekdays) {
      const date = addDays(weekStart, weekday)
      const script = SCRIPT[`${weekOffset}:${weekday}`] ?? {}
      const plannedSchedules = planSchedules(rng, weekday, script)
      const explicitMembers = new Set(plannedSchedules.flatMap((entry) => entry.members))

      const dayAbsences = planAbsences(rng, weekday, script, new Set([...reserved, ...explicitMembers]))
      const absent = new Set(dayAbsences.map((absence) => absence.employeesId))

      // The backend removes absent employees from that day's crews, so they are never in the pool.
      const available = rng.shuffle(
        FIELD_EMPLOYEES.filter(
          (employee) =>
            !reserved.has(employee.employeesId) &&
            !absent.has(employee.employeesId) &&
            !explicitMembers.has(employee.employeesId),
        ),
      )
      const crews = assignCrews(rng, plannedSchedules, available)

      plannedSchedules.forEach((entry, index) => {
        const createdAt = timestamp(rng, addDays(date, -rng.int(2, 14)))
        schedules.push({
          date,
          jobSchedulesId: nextScheduleId++,
          jobsId: entry.jobsId,
          startTime: entry.startTime,
          scheduleComment: entry.comment,
          employeesIds: crews[index] ?? [],
          created_at: createdAt,
          updated_at: rng.chance(0.5) ? createdAt : timestamp(rng, addDays(date, -1)),
        })
      })

      for (const absence of dayAbsences) {
        absences.push({ id: nextAbsenceId++, date, ...absence })
      }
    }
  }

  return {
    jobs: JOBS.map((job) => ({ ...job })),
    employees: EMPLOYEES.map((employee) => ({ ...employee })),
    schedules,
    absences,
    publishedDays: planPublishedDays(today),
  }
}

/** The fixture served in mock mode: relative to today, default seed. */
export const fixture: Fixture = createFixture()
