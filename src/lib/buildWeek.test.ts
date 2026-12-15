import { describe, expect, it } from 'vitest'
import { makeAbsence, makeEmployee, makeJob, makeSchedule } from '../test/factories'
import { buildWeek, employeeName, indexEmployees, indexJobs, UNKNOWN_JOB_NAME } from './buildWeek'
import { weekDays, type IsoDate } from './dates'

const WEEK_START = '2026-11-29'
const MONDAY = '2026-11-30'
const TUESDAY = '2026-12-01'
const WEDNESDAY = '2026-12-02'

/** Every date of the week that contains `date` is published. */
function allPublished(date: IsoDate): ReadonlySet<IsoDate> {
  return new Set(weekDays(date))
}

/** The whole week of Nov 29 - Dec 5, 2026 is published (the pre-publication behavior). */
const PUBLISHED = allPublished(WEEK_START)

const smithResidence = makeJob({
  jobsId: 157,
  number: '2559',
  name: 'Smith Residence',
  address: '12 Oak Ave, Springfield',
  type: 'Remodel',
})

const austin = makeEmployee({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt', title: 'Supervisor' })
const maria = makeEmployee({ employeesId: 34, firstName: 'Maria', lastName: 'Lopez', title: 'Labor' })
const terminated = makeEmployee({
  employeesId: 35,
  firstName: 'Tom',
  lastName: 'Gone',
  title: 'Driver',
  status: 'Terminated',
})

const jobsById = indexJobs([smithResidence])
const employeesById = indexEmployees([austin, maria, terminated])

function dayOf(days: ReturnType<typeof buildWeek>, date: string) {
  const day = days.find((candidate) => candidate.date === date)
  if (!day) {
    throw new Error(`No day ${date} in the built week`)
  }
  return day
}

describe('buildWeek', () => {
  describe('week shape', () => {
    it('returns seven days, Sunday to Saturday, even with no records', () => {
      const days = buildWeek([], [], PUBLISHED, jobsById, employeesById, WEEK_START)

      expect(days.map((day) => day.date)).toEqual([
        '2026-11-29',
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
      ])
      for (const day of days) {
        expect(day.jobs).toEqual([])
        expect(day.absences).toEqual([])
      }
    })

    it('normalizes a mid-week start date to its Sunday', () => {
      const days = buildWeek([], [], PUBLISHED, jobsById, employeesById, '2026-12-02')

      expect(days[0]?.date).toBe('2026-11-29')
      expect(days[6]?.date).toBe('2026-12-05')
    })

    it('places each record on its own date and ignores records outside the week', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: '2026-11-28' }),
        makeSchedule({ jobSchedulesId: 2, jobsId: 157, date: '2026-11-29' }),
        makeSchedule({ jobSchedulesId: 3, jobsId: 157, date: '2026-12-05' }),
        makeSchedule({ jobSchedulesId: 4, jobsId: 157, date: '2026-12-06' }),
      ]
      const absences = [
        makeAbsence({ id: 1, employeesId: 33, date: '2026-11-28' }),
        makeAbsence({ id: 2, employeesId: 33, date: '2026-12-01' }),
        makeAbsence({ id: 3, employeesId: 33, date: '2026-12-06' }),
      ]

      const days = buildWeek(schedules, absences, PUBLISHED, jobsById, employeesById, WEEK_START)

      expect(days.flatMap((day) => day.jobs.map((job) => [day.date, job.id]))).toEqual([
        ['2026-11-29', 2],
        ['2026-12-05', 3],
      ])
      expect(days.flatMap((day) => day.absences.map((absence) => [day.date, absence.id]))).toEqual([
        ['2026-12-01', 2],
      ])
    })

    it('does not mutate its inputs', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 2, jobsId: 157, date: MONDAY, startTime: '09:00:00', employeesIds: [34, 33] }),
        makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, startTime: '07:00:00' }),
      ]
      const snapshot = structuredClone(schedules)

      buildWeek(schedules, [], PUBLISHED, jobsById, employeesById, WEEK_START)

      expect(schedules).toEqual(snapshot)
    })
  })

  describe('Show schedule data only on published days', () => {
    // Jobs and absences on Monday, Tuesday and Wednesday (spec "Partially published week").
    const schedules = [
      makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, startTime: '07:00:00', employeesIds: [33, 34] }),
      makeSchedule({ jobSchedulesId: 2, jobsId: 157, date: TUESDAY, startTime: '08:00:00', employeesIds: [34] }),
      makeSchedule({ jobSchedulesId: 3, jobsId: 157, date: WEDNESDAY, startTime: '09:00:00', employeesIds: [33] }),
      makeSchedule({ jobSchedulesId: 4, jobsId: 999, date: WEDNESDAY, startTime: '10:00:00' }),
    ]
    const absences = [
      makeAbsence({ id: 1, employeesId: 35, date: MONDAY, absenceType: 'Off' }),
      makeAbsence({ id: 2, employeesId: 35, date: TUESDAY, absenceType: 'Sick' }),
      makeAbsence({ id: 3, employeesId: 34, date: WEDNESDAY, absenceType: 'Vacation' }),
    ]

    it('Partially published week: Monday and Tuesday show their jobs and absences; Wednesday shows none, even though records exist', () => {
      const days = buildWeek(schedules, absences, new Set([MONDAY, TUESDAY]), jobsById, employeesById, WEEK_START)

      const monday = dayOf(days, MONDAY)
      expect(monday.isPublished).toBe(true)
      expect(monday.jobs.map((job) => job.id)).toEqual([1])
      expect(monday.absences.map((absence) => absence.id)).toEqual([1])

      const tuesday = dayOf(days, TUESDAY)
      expect(tuesday.isPublished).toBe(true)
      expect(tuesday.jobs.map((job) => job.id)).toEqual([2])
      expect(tuesday.absences.map((absence) => absence.id)).toEqual([2])

      expect(dayOf(days, WEDNESDAY)).toEqual({ date: WEDNESDAY, isPublished: false, jobs: [], absences: [] })
    })

    it('Partially published week: an unpublished day is still one of the seven days, in order', () => {
      const days = buildWeek(schedules, absences, new Set([MONDAY, TUESDAY]), jobsById, employeesById, WEEK_START)

      expect(days.map((day) => [day.date, day.isPublished])).toEqual([
        ['2026-11-29', false],
        [MONDAY, true],
        [TUESDAY, true],
        [WEDNESDAY, false],
        ['2026-12-03', false],
        ['2026-12-04', false],
        ['2026-12-05', false],
      ])
    })

    it('a published day is unchanged by the gate: the same jobs and absences as in a fully published week, with isPublished true', () => {
      const partial = buildWeek(schedules, absences, new Set([MONDAY, TUESDAY]), jobsById, employeesById, WEEK_START)
      const full = buildWeek(schedules, absences, PUBLISHED, jobsById, employeesById, WEEK_START)

      expect(dayOf(partial, MONDAY)).toEqual(dayOf(full, MONDAY))
      expect(dayOf(partial, TUESDAY)).toEqual(dayOf(full, TUESDAY))
      expect(dayOf(partial, MONDAY)).toMatchObject({ isPublished: true })
      expect(dayOf(partial, MONDAY).jobs[0]?.crew.map((member) => member.name)).toEqual(['Austin Brandt', 'Maria Lopez'])
      expect(dayOf(partial, TUESDAY).absences).toEqual([
        { id: 2, employeeId: 35, employeeName: 'Tom Gone', type: 'Sick', comment: '' },
      ])
    })

    it('Fully published week: every day is published and shows its jobs and absences as before', () => {
      const days = buildWeek(schedules, absences, PUBLISHED, jobsById, employeesById, WEEK_START)

      expect(days.every((day) => day.isPublished)).toBe(true)
      expect(days.flatMap((day) => day.jobs.map((job) => [day.date, job.id]))).toEqual([
        [MONDAY, 1],
        [TUESDAY, 2],
        [WEDNESDAY, 3],
        [WEDNESDAY, 4],
      ])
      expect(days.flatMap((day) => day.absences.map((absence) => [day.date, absence.id]))).toEqual([
        [MONDAY, 1],
        [TUESDAY, 2],
        [WEDNESDAY, 3],
      ])
      expect(dayOf(days, WEDNESDAY).jobs[1]).toMatchObject({ name: 'Unknown job', isUnknownJob: true })
    })

    it('Nothing published: all seven days are listed, unpublished, with no jobs or absences', () => {
      const days = buildWeek(schedules, absences, new Set(), jobsById, employeesById, WEEK_START)

      expect(days).toEqual(
        weekDays(WEEK_START).map((date) => ({ date, isPublished: false, jobs: [], absences: [] })),
      )
    })

    it('Nothing published: published dates of other weeks do not publish any day of this week', () => {
      const otherWeeks = new Set([...allPublished('2026-11-22'), ...allPublished('2026-12-06')])

      const days = buildWeek(schedules, absences, otherWeeks, jobsById, employeesById, WEEK_START)

      expect(days).toHaveLength(7)
      expect(days.some((day) => day.isPublished || day.jobs.length > 0 || day.absences.length > 0)).toBe(false)
    })

    it('an unpublished Sunday and Saturday drop their records too (week boundaries)', () => {
      const sunday = '2026-11-29'
      const saturday = '2026-12-05'
      const boundaryRecords = [
        makeSchedule({ jobSchedulesId: 10, jobsId: 157, date: sunday }),
        makeSchedule({ jobSchedulesId: 11, jobsId: 157, date: saturday }),
      ]
      const boundaryAbsences = [makeAbsence({ id: 10, employeesId: 33, date: saturday })]
      const published = new Set(weekDays(WEEK_START).filter((date) => date !== sunday && date !== saturday))

      const days = buildWeek(boundaryRecords, boundaryAbsences, published, jobsById, employeesById, WEEK_START)

      expect(dayOf(days, sunday)).toEqual({ date: sunday, isPublished: false, jobs: [], absences: [] })
      expect(dayOf(days, saturday)).toEqual({ date: saturday, isPublished: false, jobs: [], absences: [] })
      expect(days.filter((day) => day.isPublished)).toHaveLength(5)
    })
  })

  describe('Resolve job details for each schedule entry', () => {
    it('Known job: jobsId 157 is shown as job "2559 - Smith Residence" with that job\'s address', () => {
      const schedule = makeSchedule({
        jobSchedulesId: 1,
        jobsId: 157,
        date: MONDAY,
        startTime: '08:30:00',
        scheduleComment: 'Bring the ladder',
      })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job).toEqual({
        id: 1,
        date: MONDAY,
        jobsId: 157,
        number: '2559',
        name: 'Smith Residence',
        address: '12 Oak Ave, Springfield',
        type: 'Remodel',
        startTime: '08:30:00',
        comment: 'Bring the ladder',
        crew: [],
        isUnknownJob: false,
      })
      expect(`${job?.number} - ${job?.name}`).toBe('2559 - Smith Residence')
    })

    it('Known job: the job number shown is the job\'s number, never its internal ID', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.number).toBe('2559')
      expect(job?.number).not.toContain('157')
    })

    it('Job missing from the catalog: the entry is still shown, labeled "Unknown job" with its internal ID', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 9, jobsId: 999, date: MONDAY, employeesIds: [33] }),
        makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY }),
      ]

      const { jobs } = dayOf(buildWeek(schedules, [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY)

      expect(jobs).toHaveLength(2)
      const unknown = jobs.find((job) => job.id === 9)
      expect(unknown).toMatchObject({
        jobsId: 999,
        name: 'Unknown job',
        number: '#999',
        address: '',
        type: '',
        isUnknownJob: true,
      })
      expect(UNKNOWN_JOB_NAME).toBe('Unknown job')
      expect(unknown?.crew.map((member) => member.name)).toEqual(['Austin Brandt'])
    })

    it('keeps an empty job address empty', () => {
      const noAddress = makeJob({ jobsId: 200, number: '2600', name: 'Yard', address: '' })
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 200, date: MONDAY })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, indexJobs([noAddress]), employeesById, WEEK_START), MONDAY).jobs

      expect(job?.address).toBe('')
      expect(job?.isUnknownJob).toBe(false)
    })

    it('turns a null schedule comment into an empty string', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, scheduleComment: null })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.comment).toBe('')
    })

    it('keeps a multi-line comment as is', () => {
      const comment = 'Line one\nLine two\n\nLine four'
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, scheduleComment: comment })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.comment).toBe(comment)
    })
  })

  describe('Resolve employee names', () => {
    it('resolves crew members to "First Last" with their title and supervisor flag', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, employeesIds: [34, 33] })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.crew).toEqual([
        { id: 33, name: 'Austin Brandt', title: 'Supervisor', isSupervisor: true },
        { id: 34, name: 'Maria Lopez', title: 'Labor', isSupervisor: false },
      ])
    })

    it('Terminated employee in an old schedule: that employee\'s name is shown in the crew', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, employeesIds: [35] })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.crew).toEqual([{ id: 35, name: 'Tom Gone', title: 'Driver', isSupervisor: false }])
    })

    it('Terminated employee: an absence of a terminated employee still shows the name', () => {
      const absence = makeAbsence({ id: 1, employeesId: 35, date: MONDAY })

      const [entry] = dayOf(buildWeek([], [absence], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).absences

      expect(entry?.employeeName).toBe('Tom Gone')
    })

    it('Employee missing from the catalog: a crew member is shown as "Employee #<id>" with no title', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, employeesIds: [404, 33] })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.crew).toEqual([
        { id: 33, name: 'Austin Brandt', title: 'Supervisor', isSupervisor: true },
        { id: 404, name: 'Employee #404', title: null, isSupervisor: false },
      ])
    })

    it('Employee missing from the catalog: an absence is shown as "Employee #<id>"', () => {
      const absence = makeAbsence({ id: 1, employeesId: 404, date: MONDAY, absenceType: 'Sick' })

      const [entry] = dayOf(buildWeek([], [absence], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).absences

      expect(entry).toEqual({ id: 1, employeeId: 404, employeeName: 'Employee #404', type: 'Sick', comment: '' })
    })

    it('employeeName resolves known and unknown IDs', () => {
      expect(employeeName(34, employeesById)).toBe('Maria Lopez')
      expect(employeeName(12345, employeesById)).toBe('Employee #12345')
    })
  })

  describe('absences', () => {
    it('resolves each absence with the employee name, absence type and comment', () => {
      const absence = makeAbsence({
        id: 5,
        employeesId: 34,
        date: '2026-12-03',
        absenceType: 'Off',
        absenceComment: 'Family event',
      })

      const thursday = dayOf(buildWeek([], [absence], PUBLISHED, jobsById, employeesById, WEEK_START), '2026-12-03')

      expect(thursday.absences).toEqual([
        { id: 5, employeeId: 34, employeeName: 'Maria Lopez', type: 'Off', comment: 'Family event' },
      ])
    })

    it('turns a null absence comment into an empty string', () => {
      const absence = makeAbsence({ id: 5, employeesId: 34, date: MONDAY, absenceComment: null })

      const [entry] = dayOf(buildWeek([], [absence], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).absences

      expect(entry?.comment).toBe('')
    })

    it('orders a day\'s absences by employee name, then by ID', () => {
      const absences = [
        makeAbsence({ id: 3, employeesId: 34, date: MONDAY }),
        makeAbsence({ id: 2, employeesId: 33, date: MONDAY }),
        makeAbsence({ id: 1, employeesId: 33, date: MONDAY, absenceType: 'Sick' }),
      ]

      const day = dayOf(buildWeek([], absences, PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY)

      expect(day.absences.map((absence) => [absence.employeeName, absence.id])).toEqual([
        ['Austin Brandt', 1],
        ['Austin Brandt', 2],
        ['Maria Lopez', 3],
      ])
    })
  })

  describe('Order jobs within a day', () => {
    const jobs = indexJobs([
      makeJob({ jobsId: 1, number: '2410' }),
      makeJob({ jobsId: 2, number: '2402' }),
      makeJob({ jobsId: 3, number: '998' }),
      makeJob({ jobsId: 4, number: '1000' }),
    ])

    it('Two jobs with different start times: job 2402 at 07:00 is listed before job 2410 at 09:00', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 10, jobsId: 1, date: MONDAY, startTime: '09:00:00' }),
        makeSchedule({ jobSchedulesId: 11, jobsId: 2, date: MONDAY, startTime: '07:00:00' }),
      ]

      const day = dayOf(buildWeek(schedules, [], PUBLISHED, jobs, employeesById, WEEK_START), MONDAY)

      expect(day.jobs.map((job) => job.number)).toEqual(['2402', '2410'])
    })

    it('orders by start time first, even when the later job has the lower number', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 10, jobsId: 2, date: MONDAY, startTime: '13:00:00' }),
        makeSchedule({ jobSchedulesId: 11, jobsId: 1, date: MONDAY, startTime: '06:30:00' }),
        makeSchedule({ jobSchedulesId: 12, jobsId: 3, date: MONDAY, startTime: '10:00:00' }),
      ]

      const day = dayOf(buildWeek(schedules, [], PUBLISHED, jobs, employeesById, WEEK_START), MONDAY)

      expect(day.jobs.map((job) => [job.startTime, job.number])).toEqual([
        ['06:30:00', '2410'],
        ['10:00:00', '998'],
        ['13:00:00', '2402'],
      ])
    })

    it('orders jobs with the same start time by job number, numerically', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 10, jobsId: 1, date: MONDAY, startTime: '07:00:00' }),
        makeSchedule({ jobSchedulesId: 11, jobsId: 4, date: MONDAY, startTime: '07:00:00' }),
        makeSchedule({ jobSchedulesId: 12, jobsId: 2, date: MONDAY, startTime: '07:00:00' }),
        makeSchedule({ jobSchedulesId: 13, jobsId: 3, date: MONDAY, startTime: '07:00:00' }),
      ]

      const day = dayOf(buildWeek(schedules, [], PUBLISHED, jobs, employeesById, WEEK_START), MONDAY)

      expect(day.jobs.map((job) => job.number)).toEqual(['998', '1000', '2402', '2410'])
    })

    it('orders entries of the same job and start time by entry ID, for a stable order', () => {
      const schedules = [
        makeSchedule({ jobSchedulesId: 30, jobsId: 2, date: MONDAY, startTime: '07:00:00' }),
        makeSchedule({ jobSchedulesId: 20, jobsId: 2, date: MONDAY, startTime: '07:00:00' }),
      ]

      const day = dayOf(buildWeek(schedules, [], PUBLISHED, jobs, employeesById, WEEK_START), MONDAY)

      expect(day.jobs.map((job) => job.id)).toEqual([20, 30])
    })
  })

  describe('Job detail crew order', () => {
    it('lists supervisors first, then the rest alphabetically', () => {
      const catalog = indexEmployees([
        makeEmployee({ employeesId: 1, firstName: 'Zoe', lastName: 'Adams', title: 'Labor' }),
        makeEmployee({ employeesId: 2, firstName: 'Yuri', lastName: 'Black', title: 'Supervisor' }),
        makeEmployee({ employeesId: 3, firstName: 'Ann', lastName: 'Carter', title: 'Driver' }),
        makeEmployee({ employeesId: 4, firstName: 'Bob', lastName: 'Dunn', title: 'Supervisor' }),
        makeEmployee({ employeesId: 5, firstName: 'Carl', lastName: 'Evans', title: 'Operator' }),
      ])
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, employeesIds: [1, 2, 3, 4, 5, 6] })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, catalog, WEEK_START), MONDAY).jobs

      expect(job?.crew.map((member) => [member.name, member.isSupervisor])).toEqual([
        ['Bob Dunn', true],
        ['Yuri Black', true],
        ['Ann Carter', false],
        ['Carl Evans', false],
        ['Employee #6', false],
        ['Zoe Adams', false],
      ])
    })

    it('No crew assigned: a schedule entry with no employees has an empty crew', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: MONDAY, employeesIds: [] })

      const [job] = dayOf(buildWeek([schedule], [], PUBLISHED, jobsById, employeesById, WEEK_START), MONDAY).jobs

      expect(job?.crew).toEqual([])
    })
  })

  describe('Preserve calendar dates', () => {
    it('Date near midnight UTC: an entry dated "2026-11-17" appears on Tuesday, November 17, 2026 (machine time zone; see timezone.test.ts for negative offsets)', () => {
      const schedule = makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: '2026-11-17' })

      const days = buildWeek([schedule], [], allPublished('2026-11-17'), jobsById, employeesById, '2026-11-17')

      expect(days.map((day) => day.jobs.length)).toEqual([0, 0, 1, 0, 0, 0, 0])
      expect(days[2]?.date).toBe('2026-11-17')
    })
  })
})

describe('indexJobs / indexEmployees', () => {
  it('index the catalogs by jobsId and employeesId', () => {
    expect(indexJobs([smithResidence]).get(157)).toBe(smithResidence)
    expect(indexJobs([smithResidence]).get(2559)).toBeUndefined()
    expect(indexEmployees([austin, maria]).get(34)).toBe(maria)
  })
})
