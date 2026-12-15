import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import type { Employee } from '../api/types'
import type { Fixture } from './fixture'
import {
  createFixture,
  DEFAULT_FIXTURE_SEED,
  FIXTURE_REFS,
  UNKNOWN_EMPLOYEE_ID,
  UNKNOWN_JOB_ID,
} from './fixture'
import { addDays, addWeeks, weekDays, weekStartOf } from '../lib/dates'

/**
 * Task 3.1 / 3.4 (design.md Decision 12): the seeded mock fixture, relative to today, contains every
 * case the views and the specs rely on. `today` is always pinned, never read from the real clock.
 *
 * Anchors cover a mid-week day (the spec's "Opening the app on a Wednesday" week), both week
 * boundaries (Sunday and Saturday), a year boundary and a leap day.
 */

declare const process: { env: Record<string, string | undefined> }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const SEED = DEFAULT_FIXTURE_SEED

const ANCHORS = [
  ['Thursday, Dec 3, 2026', '2026-12-03'],
  ['Wednesday, Dec 2, 2026', '2026-12-02'],
  ['Sunday, Nov 29, 2026 (first day of the week)', '2026-11-29'],
  ['Saturday, Dec 5, 2026 (last day of the week)', '2026-12-05'],
  ['Thursday, Dec 31, 2026 (year boundary)', '2026-12-31'],
  ['Tuesday, Feb 29, 2028 (leap day)', '2028-02-29'],
] as const

function countBy<T>(items: readonly T[], key: (item: T) => string | number): Map<string | number, number> {
  const counts = new Map<string | number, number>()
  for (const item of items) {
    counts.set(key(item), (counts.get(key(item)) ?? 0) + 1)
  }
  return counts
}

function schedulesOn(fixture: Fixture, date: string) {
  return fixture.schedules.filter((schedule) => schedule.date === date)
}

function absencesOn(fixture: Fixture, date: string) {
  return fixture.absences.filter((absence) => absence.date === date)
}

function employeeById(fixture: Fixture): Map<number, Employee> {
  return new Map(fixture.employees.map((employee) => [employee.employeesId, employee]))
}

/** Sunday-based week starts that hold at least one schedule. */
function scheduledWeeks(fixture: Fixture): string[] {
  return [...new Set(fixture.schedules.map((schedule) => weekStartOf(schedule.date)))].sort()
}

describe.each(ANCHORS)('Mock fixture with today = %s', (_label, today) => {
  const fixture = createFixture({ today, seed: SEED })
  const currentWeek = weekStartOf(today)

  it('uses valid YYYY-MM-DD calendar dates in every schedule and absence', () => {
    for (const record of [...fixture.schedules, ...fixture.absences]) {
      expect(record.date).toMatch(ISO_DATE)
      // A real calendar day survives a round trip through the date helpers unchanged.
      expect(addDays(record.date, 0)).toBe(record.date)
    }
  })

  it('covers about 2-3 weeks relative to today, including the current week', () => {
    const weeks = scheduledWeeks(fixture)

    expect(weeks.length).toBeGreaterThanOrEqual(2)
    expect(weeks.length).toBeLessThanOrEqual(3)
    expect(weeks).toContain(currentWeek)
    for (const week of weeks) {
      expect(week >= addWeeks(currentWeek, -2) && week <= addWeeks(currentWeek, 2)).toBe(true)
    }
    for (const absence of fixture.absences) {
      expect(weeks).toContain(weekStartOf(absence.date))
    }
  })

  it('has busy days with 4 to 6 jobs, including one in the current week, and no day above 6', () => {
    const perDay = countBy(fixture.schedules, (schedule) => schedule.date)
    const busyDays = [...perDay].filter(([, count]) => count >= 4).map(([date]) => String(date))

    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(6)
    expect(busyDays.length).toBeGreaterThan(0)
    expect(busyDays.some((date) => weekStartOf(date) === currentWeek)).toBe(true)
  })

  it('has an empty Sunday within the covered weeks', () => {
    const emptySundays = scheduledWeeks(fixture).filter(
      (sunday) => schedulesOn(fixture, sunday).length === 0 && absencesOn(fixture, sunday).length === 0,
    )

    expect(emptySundays.length).toBeGreaterThan(0)
  })

  it('has crews from 1 to 12 members, including supervisors', () => {
    const employees = employeeById(fixture)
    const crewSizes = fixture.schedules.map((schedule) => schedule.employeesIds.length).filter((size) => size > 0)
    const isSupervisor = (id: number) => employees.get(id)?.title === 'Supervisor'

    expect(Math.min(...crewSizes)).toBe(1)
    expect(Math.max(...crewSizes)).toBe(12)

    const largestCrew = fixture.schedules.find((schedule) => schedule.employeesIds.length === 12)
    expect(largestCrew?.employeesIds.some(isSupervisor)).toBe(true)
    expect(fixture.schedules.filter((schedule) => schedule.employeesIds.some(isSupervisor)).length).toBeGreaterThan(1)
  })

  it('has one long multi-line comment', () => {
    const multiLine = fixture.schedules
      .map((schedule) => schedule.scheduleComment ?? '')
      .filter((comment) => comment.includes('\n'))

    expect(multiLine.length).toBeGreaterThanOrEqual(1)
    const longest = multiLine.reduce((a, b) => (b.length > a.length ? b : a))
    expect(longest.split('\n').length).toBeGreaterThanOrEqual(3)
    expect(longest.length).toBeGreaterThanOrEqual(150)
  })

  it('has an empty comment', () => {
    expect(fixture.schedules.some((schedule) => schedule.scheduleComment === '')).toBe(true)
  })

  it('has a job with no crew', () => {
    expect(fixture.schedules.some((schedule) => schedule.employeesIds.length === 0)).toBe(true)
  })

  it('has several absence types', () => {
    const types = new Set(fixture.absences.map((absence) => absence.absenceType))

    expect(types.size).toBeGreaterThanOrEqual(3)
    expect(types).toContain('Off')
  })

  it('references an unknown job ID (and no other job missing from the catalog)', () => {
    const catalog = new Set(fixture.jobs.map((job) => job.jobsId))
    const unknown = new Set(fixture.schedules.map((schedule) => schedule.jobsId).filter((id) => !catalog.has(id)))

    expect(catalog.has(UNKNOWN_JOB_ID)).toBe(false)
    expect([...unknown]).toEqual([UNKNOWN_JOB_ID])
  })

  it('references an unknown employee ID (and no other employee missing from the catalog)', () => {
    const catalog = new Set(fixture.employees.map((employee) => employee.employeesId))
    const referenced = [
      ...fixture.schedules.flatMap((schedule) => schedule.employeesIds),
      ...fixture.absences.map((absence) => absence.employeesId),
    ]
    const unknown = new Set(referenced.filter((id) => !catalog.has(id)))

    expect(catalog.has(UNKNOWN_EMPLOYEE_ID)).toBe(false)
    expect([...unknown]).toEqual([UNKNOWN_EMPLOYEE_ID])
    expect(fixture.schedules.some((schedule) => schedule.employeesIds.includes(UNKNOWN_EMPLOYEE_ID))).toBe(true)
  })

  it('is internally consistent: unique IDs, nobody on two crews the same day, absentees not on crews', () => {
    expect(new Set(fixture.schedules.map((s) => s.jobSchedulesId)).size).toBe(fixture.schedules.length)
    expect(new Set(fixture.absences.map((a) => a.id)).size).toBe(fixture.absences.length)
    expect(new Set(fixture.jobs.map((j) => j.jobsId)).size).toBe(fixture.jobs.length)
    expect(new Set(fixture.employees.map((e) => e.employeesId)).size).toBe(fixture.employees.length)

    for (const date of new Set(fixture.schedules.map((schedule) => schedule.date))) {
      const crewMembers = schedulesOn(fixture, date).flatMap((schedule) => schedule.employeesIds)
      expect(new Set(crewMembers).size, `duplicate crew member on ${date}`).toBe(crewMembers.length)
      for (const absence of absencesOn(fixture, date)) {
        expect(crewMembers, `absent employee ${absence.employeesId} on a crew on ${date}`).not.toContain(
          absence.employeesId,
        )
      }
    }
  })

  it('places the documented FIXTURE_REFS records in the current week', () => {
    const [, monday, tuesday, , thursday] = weekDays(currentWeek)
    const maria = FIXTURE_REFS.myScheduleEmployeeId
    const jobNumber = new Map(fixture.jobs.map((job) => [job.jobsId, job.number]))
    const mariaJobs = fixture.schedules
      .filter((schedule) => weekStartOf(schedule.date) === currentWeek && schedule.employeesIds.includes(maria))
      .map((schedule) => [schedule.date, jobNumber.get(schedule.jobsId)])
    const mariaAbsences = fixture.absences
      .filter((absence) => weekStartOf(absence.date) === currentWeek && absence.employeesId === maria)
      .map((absence) => [absence.date, absence.absenceType])

    // "Employee assigned on Monday and Tuesday" and "Employee absent on a day" (my-schedule spec).
    expect(mariaJobs).toEqual([
      [monday, '2402'],
      [tuesday, '2415'],
    ])
    expect(mariaAbsences).toEqual([[thursday, 'Off']])

    const employees = employeeById(fixture)
    const smiths = fixture.employees.filter((e) => `${e.firstName} ${e.lastName}`.toLowerCase().includes('smith'))
    expect(smiths.map((e) => e.employeesId)).toEqual([FIXTURE_REFS.smithEmployeeId])

    expect(employees.get(FIXTURE_REFS.terminatedCrewMemberId)?.status).toBe('Terminated')
    const previousWeek = addWeeks(currentWeek, -1)
    expect(
      fixture.schedules.some(
        (schedule) =>
          weekStartOf(schedule.date) === previousWeek &&
          schedule.employeesIds.includes(FIXTURE_REFS.terminatedCrewMemberId),
      ),
    ).toBe(true)

    expect(fixture.jobs.find((job) => job.jobsId === FIXTURE_REFS.smithResidenceJobsId)?.name).toBe('Smith Residence')
    expect(fixture.jobs.filter((job) => job.address === '').map((job) => job.jobsId)).toEqual([
      FIXTURE_REFS.emptyAddressJobsId,
    ])
  })
})

describe.each(ANCHORS)('Mock fixture publication horizon with today = %s', (_label, today) => {
  const fixture = createFixture({ today, seed: SEED })
  const currentWeek = weekStartOf(today)
  const nextWeek = addWeeks(currentWeek, 1)
  const unpublished = FIXTURE_REFS.unpublishedDates(today)
  const publishedDates = fixture.publishedDays.map((day) => day.date)
  /** Sunday of the previous week to Saturday of the next week. */
  const fixtureDates = [
    ...weekDays(addWeeks(currentWeek, -1)),
    ...weekDays(currentWeek),
    ...weekDays(nextWeek),
  ]

  it("FIXTURE_REFS.unpublishedDates are next week's Thursday, Friday and Saturday", () => {
    const [, , , , thursday, friday, saturday] = weekDays(nextWeek)

    expect(unpublished).toEqual([thursday, friday, saturday])
  })

  it('Unpublished days in mock mode: the unpublished dates are exactly the fixture dates missing from publishedDays', () => {
    expect(fixtureDates.filter((date) => !publishedDates.includes(date))).toEqual(unpublished)
  })

  it('publishes every other date of the three weeks, Sundays included, once each and in order', () => {
    expect(publishedDates).toEqual(fixtureDates.filter((date) => !unpublished.includes(date)))
    expect(new Set(publishedDates).size).toBe(publishedDates.length)
    for (const date of publishedDates) {
      expect(date).toMatch(ISO_DATE)
    }
  })

  it('Unpublished days in mock mode: each unpublished date still has schedules and at least one absence', () => {
    for (const date of unpublished) {
      expect(schedulesOn(fixture, date).length, `schedules on ${date}`).toBeGreaterThan(0)
      expect(absencesOn(fixture, date).length, `absences on ${date}`).toBeGreaterThan(0)
    }
  })

  it('every schedule and absence outside the unpublished dates is on a published date', () => {
    const published = new Set(publishedDates)
    const recordDates = [...fixture.schedules, ...fixture.absences].map((record) => record.date)

    expect(recordDates.filter((date) => !published.has(date) && !unpublished.includes(date))).toEqual([])
  })

  it('keeps the scripted scenarios published: Maria\'s current-week Monday, Tuesday and Thursday, and next week\'s Monday', () => {
    const [, monday, tuesday, , thursday] = weekDays(currentWeek)

    expect(publishedDates).toEqual(expect.arrayContaining([monday, tuesday, thursday, addDays(nextWeek, 1)]))
    expect(publishedDates).toEqual(expect.arrayContaining(weekDays(currentWeek)))
  })

  it('records each day as published by "office" at 18:00 the evening before', () => {
    for (const day of fixture.publishedDays) {
      expect(day).toEqual({ date: day.date, publishedAt: `${addDays(day.date, -1)}T18:00:00`, publishedBy: 'office' })
    }
  })

  it("has a scripted Sick absence for employee 213 on next week's unpublished Saturday", () => {
    const saturday = unpublished[2] as string

    expect(absencesOn(fixture, saturday)).toEqual(
      expect.arrayContaining([expect.objectContaining({ employeesId: 213, absenceType: 'Sick' })]),
    )
  })
})

describe('Mock fixture determinism', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gives an identical fixture for the same seed and the same today', () => {
    expect(createFixture({ today: '2026-12-03', seed: 42 })).toEqual(createFixture({ today: '2026-12-03', seed: 42 }))
    expect(createFixture({ today: '2026-12-03', seed: 7 })).toEqual(createFixture({ today: '2026-12-03', seed: 7 }))
  })

  it('uses DEFAULT_FIXTURE_SEED when no seed is given', () => {
    expect(createFixture({ today: '2026-12-03' })).toEqual(createFixture({ today: '2026-12-03', seed: DEFAULT_FIXTURE_SEED }))
  })

  it('gives a different fixture for a different seed', () => {
    expect(createFixture({ today: '2026-12-03', seed: 1 })).not.toEqual(createFixture({ today: '2026-12-03', seed: 2 }))
  })

  it('shifts every date by one week when today moves one week later', () => {
    const base = createFixture({ today: '2026-12-03', seed: SEED })
    const nextWeek = createFixture({ today: '2026-12-10', seed: SEED })

    expect(nextWeek.schedules.map((s) => s.date)).toEqual(base.schedules.map((s) => addDays(s.date, 7)))
    expect(nextWeek.absences.map((a) => a.date)).toEqual(base.absences.map((a) => addDays(a.date, 7)))
    expect(nextWeek.publishedDays.map((d) => d.date)).toEqual(base.publishedDays.map((d) => addDays(d.date, 7)))
  })

  it('does not depend on the seed for the publication horizon', () => {
    expect(createFixture({ today: '2026-12-03', seed: 1 }).publishedDays).toEqual(
      createFixture({ today: '2026-12-03', seed: 2 }).publishedDays,
    )
  })

  it('FIXTURE_REFS.unpublishedDates defaults to the local today (late evening stays on the same day)', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 3, 23, 30))

    expect(FIXTURE_REFS.unpublishedDates()).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
  })

  it("defaults today to the local calendar date (late evening stays on the same day)", () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 3, 23, 30))

    expect(createFixture({ seed: SEED })).toEqual(createFixture({ today: '2026-12-03', seed: SEED }))
  })
})

describe('Mock fixture under a negative UTC offset (America/Chicago)', () => {
  const ORIGINAL_TZ = process.env.TZ

  afterAll(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = ORIGINAL_TZ
    }
  })

  it('Date near midnight UTC: generates the same calendar dates as in UTC', () => {
    process.env.TZ = 'UTC'
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('UTC')
    const inUtc = createFixture({ today: '2026-12-03', seed: SEED })

    process.env.TZ = 'America/Chicago'
    // Proof that the worker now runs behind UTC.
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Chicago')
    expect(new Date('2026-11-17').getDate()).toBe(16)
    const inChicago = createFixture({ today: '2026-12-03', seed: SEED })

    expect(inChicago).toEqual(inUtc)
    const sunday = '2026-11-29'
    expect(weekStartOf('2026-12-03')).toBe(sunday)
    expect(inChicago.schedules.filter((schedule) => schedule.date === sunday)).toEqual([])
    expect(inChicago.schedules.some((schedule) => schedule.date === '2026-11-30')).toBe(true)
  })
})
