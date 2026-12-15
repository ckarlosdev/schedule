import { describe, expect, it } from 'vitest'
import { makeAbsence, makeEmployee, makeJob, makeSchedule } from '../test/factories'
import { buildWeek, indexEmployees, indexJobs } from './buildWeek'
import { weekDays } from './dates'
import { filterByEmployee, filterByJob, selectDays } from './filters'
import type { Day } from './schedule'

/**
 * Week of Sun Nov 29 - Sat Dec 5, 2026.
 * - ME (33) is on job 2402 on Monday and on job 2415 on Tuesday; other jobs run those days too.
 * - ME has an "Off" absence on Thursday; another employee is absent that day too.
 * - ME has neither a job nor an absence on Friday, while others do.
 * - Job 2420 runs on Monday and Wednesday without ME.
 */
const ME = 33
const OTHER = 34
const THIRD = 35

const SUNDAY = '2026-11-29'
const MONDAY = '2026-11-30'
const TUESDAY = '2026-12-01'
const WEDNESDAY = '2026-12-02'
const THURSDAY = '2026-12-03'
const FRIDAY = '2026-12-04'

const JOB_2402 = 402
const JOB_2410 = 410
const JOB_2415 = 415
const JOB_2420 = 420

const jobsById = indexJobs([
  makeJob({ jobsId: JOB_2402, number: '2402', name: 'Smith Residence' }),
  makeJob({ jobsId: JOB_2410, number: '2410', name: 'Oak Plaza' }),
  makeJob({ jobsId: JOB_2415, number: '2415', name: 'River Barn' }),
  makeJob({ jobsId: JOB_2420, number: '2420', name: 'Hill Garage' }),
])

const employeesById = indexEmployees([
  makeEmployee({ employeesId: ME, firstName: 'Austin', lastName: 'Brandt' }),
  makeEmployee({ employeesId: OTHER, firstName: 'Maria', lastName: 'Lopez' }),
  makeEmployee({ employeesId: THIRD, firstName: 'Tom', lastName: 'Reed', title: 'Supervisor' }),
])

const schedules = [
  makeSchedule({ jobSchedulesId: 1, jobsId: JOB_2402, date: MONDAY, startTime: '07:00:00', employeesIds: [ME, OTHER] }),
  makeSchedule({ jobSchedulesId: 2, jobsId: JOB_2410, date: MONDAY, startTime: '08:00:00', employeesIds: [THIRD] }),
  makeSchedule({ jobSchedulesId: 3, jobsId: JOB_2420, date: MONDAY, startTime: '09:00:00', employeesIds: [OTHER] }),
  makeSchedule({ jobSchedulesId: 4, jobsId: JOB_2415, date: TUESDAY, startTime: '07:00:00', employeesIds: [THIRD, ME] }),
  makeSchedule({ jobSchedulesId: 5, jobsId: JOB_2402, date: TUESDAY, startTime: '08:00:00', employeesIds: [OTHER] }),
  makeSchedule({ jobSchedulesId: 6, jobsId: JOB_2420, date: WEDNESDAY, startTime: '07:00:00', employeesIds: [OTHER, THIRD] }),
  makeSchedule({ jobSchedulesId: 7, jobsId: JOB_2402, date: WEDNESDAY, startTime: '10:00:00', employeesIds: [] }),
  makeSchedule({ jobSchedulesId: 8, jobsId: JOB_2410, date: FRIDAY, startTime: '07:00:00', employeesIds: [OTHER] }),
]

const absences = [
  makeAbsence({ id: 1, employeesId: ME, date: THURSDAY, absenceType: 'Off', absenceComment: 'Doctor appointment' }),
  makeAbsence({ id: 2, employeesId: OTHER, date: THURSDAY, absenceType: 'Sick' }),
  makeAbsence({ id: 3, employeesId: THIRD, date: FRIDAY, absenceType: 'Vacation' }),
  makeAbsence({ id: 4, employeesId: OTHER, date: MONDAY, absenceType: 'Late' }),
]

function buildDays(): Day[] {
  return buildWeek(schedules, absences, new Set(weekDays(SUNDAY)), jobsById, employeesById, SUNDAY)
}

function dayOf(days: readonly Day[], date: string): Day {
  const day = days.find((candidate) => candidate.date === date)
  if (!day) {
    throw new Error(`No day ${date}`)
  }
  return day
}

function jobNumbers(days: readonly Day[], date: string): string[] {
  return dayOf(days, date).jobs.map((job) => job.number)
}

/** [date, job numbers, absence IDs] per day, for whole-week comparisons. */
function summary(days: readonly Day[]) {
  return days.map((day) => [day.date, day.jobs.map((job) => job.number), day.absences.map((absence) => absence.id)])
}

describe('filterByEmployee', () => {
  it('Employee assigned on Monday and Tuesday: shows only job 2402 on Monday and job 2415 on Tuesday', () => {
    const days = filterByEmployee(buildDays(), ME)

    expect(jobNumbers(days, MONDAY)).toEqual(['2402'])
    expect(jobNumbers(days, TUESDAY)).toEqual(['2415'])
    expect(jobNumbers(days, WEDNESDAY)).toEqual([])
    expect(jobNumbers(days, FRIDAY)).toEqual([])
  })

  it('Employee absent on a day: Thursday keeps the employee\'s "Off" absence with its type and comment', () => {
    const thursday = dayOf(filterByEmployee(buildDays(), ME), THURSDAY)

    expect(thursday.jobs).toEqual([])
    expect(thursday.absences).toEqual([
      { id: 1, employeeId: ME, employeeName: 'Austin Brandt', type: 'Off', comment: 'Doctor appointment' },
    ])
  })

  it('Unscheduled day: Friday has neither jobs nor absences for the employee (the UI shows "Not scheduled")', () => {
    const friday = dayOf(filterByEmployee(buildDays(), ME), FRIDAY)

    expect(friday).toEqual({ date: FRIDAY, isPublished: true, jobs: [], absences: [] })
  })

  it('Employee filter applied: each day shows only jobs whose crew includes the employee and that employee\'s absences', () => {
    expect(summary(filterByEmployee(buildDays(), OTHER))).toEqual([
      [SUNDAY, [], []],
      [MONDAY, ['2402', '2420'], [4]],
      [TUESDAY, ['2402'], []],
      [WEDNESDAY, ['2420'], []],
      [THURSDAY, [], [2]],
      [FRIDAY, ['2410'], []],
      ['2026-12-05', [], []],
    ])
  })

  it('keeps the full crew of a matching job, so the employee can be highlighted among the others', () => {
    const [job] = dayOf(filterByEmployee(buildDays(), ME), MONDAY).jobs

    expect(job?.crew.map((member) => member.id).sort()).toEqual([ME, OTHER])
  })

  it('keeps all seven days in order and does not mutate the input', () => {
    const days = buildDays()
    const snapshot = structuredClone(days)

    const filtered = filterByEmployee(days, ME)

    expect(filtered.map((day) => day.date)).toEqual(days.map((day) => day.date))
    expect(days).toEqual(snapshot)
  })

  it('returns seven empty days for an employee with no entries', () => {
    const filtered = filterByEmployee(buildDays(), 9999)

    expect(filtered).toHaveLength(7)
    expect(filtered.every((day) => day.jobs.length === 0 && day.absences.length === 0)).toBe(true)
  })
})

describe('filterByJob', () => {
  it('Job filter applied: only entries for job 2402 are shown, and absences are hidden', () => {
    expect(summary(filterByJob(buildDays(), JOB_2402))).toEqual([
      [SUNDAY, [], []],
      [MONDAY, ['2402'], []],
      [TUESDAY, ['2402'], []],
      [WEDNESDAY, ['2402'], []],
      [THURSDAY, [], []],
      [FRIDAY, [], []],
      ['2026-12-05', [], []],
    ])
  })

  it('filters by jobsId, keeping entries whatever their crew (including an empty crew)', () => {
    const wednesday = dayOf(filterByJob(buildDays(), JOB_2402), WEDNESDAY)

    expect(wednesday.jobs).toHaveLength(1)
    expect(wednesday.jobs[0]).toMatchObject({ id: 7, jobsId: JOB_2402, crew: [] })
  })

  it('Job filter across weeks: a week without the job gives seven days with no entries', () => {
    const nextWeek = buildWeek(
      [makeSchedule({ jobSchedulesId: 50, jobsId: JOB_2410, date: '2026-12-07' })],
      [makeAbsence({ id: 50, employeesId: ME, date: '2026-12-08' })],
      new Set(weekDays('2026-12-06')),
      jobsById,
      employeesById,
      '2026-12-06',
    )

    const filtered = filterByJob(nextWeek, JOB_2402)

    expect(filtered.map((day) => day.date)).toEqual(nextWeek.map((day) => day.date))
    expect(filtered.every((day) => day.jobs.length === 0 && day.absences.length === 0)).toBe(true)
  })

  it('does not mutate the input', () => {
    const days = buildDays()
    const snapshot = structuredClone(days)

    filterByJob(days, JOB_2402)

    expect(days).toEqual(snapshot)
  })
})

describe('selectDays', () => {
  const everything = summary(buildDays())

  it('Switching to Everyone: all scheduled jobs and all absences for the week are shown', () => {
    const days = selectDays(buildDays(), { mode: 'everyone', identity: { employeeId: ME }, searchFilter: null })

    expect(summary(days)).toEqual(everything)
  })

  it('My week mode: with a chosen employee, shows only that employee\'s jobs and absences', () => {
    const days = selectDays(buildDays(), { mode: 'mine', identity: { employeeId: ME }, searchFilter: null })

    expect(summary(days)).toEqual(summary(filterByEmployee(buildDays(), ME)))
    expect(jobNumbers(days, MONDAY)).toEqual(['2402'])
    expect(jobNumbers(days, TUESDAY)).toEqual(['2415'])
    expect(dayOf(days, THURSDAY).absences.map((absence) => absence.type)).toEqual(['Off'])
    expect(dayOf(days, FRIDAY)).toEqual({ date: FRIDAY, isPublished: true, jobs: [], absences: [] })
  })

  it('"mine" without a chosen employee (picker skipped) shows the full week', () => {
    const days = selectDays(buildDays(), { mode: 'mine', identity: { skipped: true }, searchFilter: null })

    expect(summary(days)).toEqual(everything)
  })

  it('"mine" with no identity at all shows the full week', () => {
    const days = selectDays(buildDays(), { mode: 'mine', identity: null, searchFilter: null })

    expect(summary(days)).toEqual(everything)
  })

  describe('Search filter takes precedence over My week', () => {
    // Here the user in "My week" is OTHER (34), who is not on job 2415's crew.
    const otherMyWeek = { mode: 'mine' as const, identity: { employeeId: OTHER } }

    it('Searching while in My week: selecting job 2415, on which the user is not assigned, shows all entries for job 2415', () => {
      expect(
        filterByEmployee(buildDays(), OTHER).flatMap((day) => day.jobs).some((job) => job.jobsId === JOB_2415),
      ).toBe(false)

      const filtered = selectDays(buildDays(), { ...otherMyWeek, searchFilter: { type: 'job', id: JOB_2415 } })

      expect(summary(filtered)).toEqual(summary(filterByJob(buildDays(), JOB_2415)))
      expect(jobNumbers(filtered, TUESDAY)).toEqual(['2415'])
      expect(dayOf(filtered, TUESDAY).jobs[0]?.crew.map((member) => member.id)).not.toContain(OTHER)
      expect(filtered.flatMap((day) => day.jobs).every((job) => job.jobsId === JOB_2415)).toBe(true)
      expect(filtered.every((day) => day.absences.length === 0)).toBe(true)
    })

    it('Searching while in My week: clearing the filter returns to "My week"', () => {
      const cleared = selectDays(buildDays(), { ...otherMyWeek, searchFilter: null })

      expect(summary(cleared)).toEqual(summary(filterByEmployee(buildDays(), OTHER)))
      expect(jobNumbers(cleared, TUESDAY)).toEqual(['2402'])
    })

    it('a job filter also shows entries on days the user has none (job 2420 on Monday and Wednesday)', () => {
      const filtered = selectDays(buildDays(), {
        mode: 'mine',
        identity: { employeeId: ME },
        searchFilter: { type: 'job', id: JOB_2420 },
      })

      expect(jobNumbers(filtered, MONDAY)).toEqual(['2420'])
      expect(jobNumbers(filtered, WEDNESDAY)).toEqual(['2420'])
    })

    it('an employee search filter overrides "My week" for another employee', () => {
      const days = selectDays(buildDays(), {
        mode: 'mine',
        identity: { employeeId: ME },
        searchFilter: { type: 'employee', id: OTHER },
      })

      expect(summary(days)).toEqual(summary(filterByEmployee(buildDays(), OTHER)))
      expect(jobNumbers(days, MONDAY)).toEqual(['2402', '2420'])
    })

    it.each([
      ['Everyone with a chosen employee', { mode: 'everyone' as const, identity: { employeeId: ME } }],
      ['Everyone without an identity', { mode: 'everyone' as const, identity: null }],
      ['My week after skipping the picker', { mode: 'mine' as const, identity: { skipped: true as const } }],
    ])('Clearing the filter: a job filter applies the same in %s', (_label, modeOptions) => {
      const days = selectDays(buildDays(), { ...modeOptions, searchFilter: { type: 'job', id: JOB_2402 } })

      expect(summary(days)).toEqual(summary(filterByJob(buildDays(), JOB_2402)))
    })
  })

  it('always returns seven days', () => {
    const options = [
      { mode: 'everyone' as const, identity: null, searchFilter: null },
      { mode: 'mine' as const, identity: { employeeId: ME }, searchFilter: null },
      { mode: 'mine' as const, identity: { employeeId: ME }, searchFilter: { type: 'job' as const, id: 1 } },
      { mode: 'everyone' as const, identity: null, searchFilter: { type: 'employee' as const, id: 1 } },
    ]

    for (const option of options) {
      expect(selectDays(buildDays(), option)).toHaveLength(7)
    }
  })
})

describe('Unpublished days in modes and filters (filters keep isPublished)', () => {
  /**
   * The same week, but only Sunday to Wednesday is published: ME's Thursday "Off" absence, and
   * job 2410 and THIRD's absence on Friday, are dropped by buildWeek (the single publication gate).
   */
  const PUBLISHED_DATES = new Set([SUNDAY, MONDAY, TUESDAY, WEDNESDAY])

  function partiallyPublished(): Day[] {
    return buildWeek(schedules, absences, PUBLISHED_DATES, jobsById, employeesById, SUNDAY)
  }

  const EXPECTED_FLAGS = [true, true, true, true, false, false, false]

  function flags(days: readonly Day[]) {
    return days.map((day) => day.isPublished)
  }

  it('filterByEmployee keeps each day\'s isPublished', () => {
    expect(flags(partiallyPublished())).toEqual(EXPECTED_FLAGS)

    expect(flags(filterByEmployee(partiallyPublished(), ME))).toEqual(EXPECTED_FLAGS)
    expect(flags(filterByEmployee(partiallyPublished(), 9999))).toEqual(EXPECTED_FLAGS)
  })

  it('filterByJob keeps each day\'s isPublished', () => {
    expect(flags(filterByJob(partiallyPublished(), JOB_2410))).toEqual(EXPECTED_FLAGS)
    expect(flags(filterByJob(partiallyPublished(), 12345))).toEqual(EXPECTED_FLAGS)
  })

  it.each([
    ['Everyone', { mode: 'everyone' as const, identity: { employeeId: ME }, searchFilter: null }],
    ['My week', { mode: 'mine' as const, identity: { employeeId: ME }, searchFilter: null }],
    ['My week after skipping the picker', { mode: 'mine' as const, identity: { skipped: true as const }, searchFilter: null }],
    ['a job filter', { mode: 'mine' as const, identity: { employeeId: ME }, searchFilter: { type: 'job' as const, id: JOB_2410 } }],
    ['an employee filter', { mode: 'everyone' as const, identity: null, searchFilter: { type: 'employee' as const, id: THIRD } }],
  ])('selectDays keeps each day\'s isPublished in %s', (_label, options) => {
    const days = selectDays(partiallyPublished(), options)

    expect(days).toHaveLength(7)
    expect(flags(days)).toEqual(EXPECTED_FLAGS)
  })

  it('a fully published week stays fully published through every filter', () => {
    const days = buildDays()

    expect(filterByEmployee(days, ME).every((day) => day.isPublished)).toBe(true)
    expect(filterByJob(days, JOB_2402).every((day) => day.isPublished)).toBe(true)
    expect(selectDays(days, { mode: 'mine', identity: { employeeId: ME }, searchFilter: null }).every((day) => day.isPublished)).toBe(true)
  })

  it('My week with an absence on an unpublished day: Thursday is unpublished and shows no absence', () => {
    // In a fully published week ME has an "Off" absence on Thursday (see filterByEmployee above).
    const days = selectDays(partiallyPublished(), { mode: 'mine', identity: { employeeId: ME }, searchFilter: null })

    expect(jobNumbers(days, MONDAY)).toEqual(['2402'])
    expect(jobNumbers(days, TUESDAY)).toEqual(['2415'])
    expect(dayOf(days, THURSDAY)).toEqual({ date: THURSDAY, isPublished: false, jobs: [], absences: [] })
  })

  it('Job filter across a partially published week: Monday (published) shows the entry; Friday (not published) shows none', () => {
    // Job 2410 runs on Monday and Friday.
    const days = selectDays(partiallyPublished(), {
      mode: 'everyone',
      identity: null,
      searchFilter: { type: 'job', id: JOB_2410 },
    })

    expect(dayOf(days, MONDAY)).toMatchObject({ isPublished: true })
    expect(jobNumbers(days, MONDAY)).toEqual(['2410'])
    expect(dayOf(days, FRIDAY)).toEqual({ date: FRIDAY, isPublished: false, jobs: [], absences: [] })
  })

  it('Employee filter: the employee\'s absence on an unpublished Friday is not shown; published days keep their jobs', () => {
    // THIRD: jobs on Monday to Wednesday (published) and a Vacation absence on Friday (unpublished).
    const days = filterByEmployee(partiallyPublished(), THIRD)

    expect(summary(days)).toEqual([
      [SUNDAY, [], []],
      [MONDAY, ['2410'], []],
      [TUESDAY, ['2415'], []],
      [WEDNESDAY, ['2420'], []],
      [THURSDAY, [], []],
      [FRIDAY, [], []],
      ['2026-12-05', [], []],
    ])
    expect(dayOf(days, FRIDAY).isPublished).toBe(false)
  })
})
