import { afterAll, describe, expect, it } from 'vitest'
import { makeAbsence, makeJob, makeSchedule } from '../test/factories'
import { buildWeek, indexEmployees, indexJobs } from './buildWeek'
import {
  addDays,
  addWeeks,
  formatDayOfMonth,
  formatFullDate,
  formatMonthDayYear,
  formatMonthShort,
  formatWeekdayLong,
  formatWeekdayMonthDay,
  formatWeekdayShort,
  formatWeekdayShortMonthDay,
  formatWeekRange,
  isToday,
  parseIsoDate,
  relativeDayLabel,
  todayIso,
  weekDays,
  weekRange,
  weekStartOf,
} from './dates'
import { parseScheduleParams } from './scheduleParams'

/**
 * Requirement "Preserve calendar dates" (schedule-data spec) and design.md Decisions 4 and 13:
 * a YYYY-MM-DD date must never shift to another day in a time zone behind UTC.
 *
 * Vitest workers inherit the machine's time zone, and package.json/configs must not change, so
 * this file forces a negative UTC offset in two independent ways:
 *
 * 1. Child process (primary): a fresh `node` process is spawned with `TZ=America/Chicago` set
 *    before it starts. It loads the real `src/lib/dates.ts` and `src/lib/buildWeek.ts` with
 *    Node's built-in type stripping plus a tiny resolve hook (for the extensionless imports),
 *    and reports its results as JSON.
 * 2. In-process: `process.env.TZ` is assigned in this worker. Node applies a runtime TZ change to
 *    both `Date` and ICU; each case first PROVES the zone is in effect (resolved `Intl` zone,
 *    positive `getTimezoneOffset()`, and the naive `new Date("2026-11-17")` landing on Nov 16)
 *    before asserting app behavior, so it can never pass silently in the wrong zone.
 *
 * Node typing: tsconfig.app.json does not load @types/node for src/, and a global
 * `/// <reference types="node" />` here would leak Node globals into the app's type checking.
 * So the few Node APIs used below are typed locally and loaded with a dynamic `import()`.
 */

declare const process: {
  env: Record<string, string | undefined>
  cwd: () => string
  execPath: string
}

interface NodeBuiltins {
  spawnSync: (
    command: string,
    args: readonly string[],
    options: { cwd: string; env: Record<string, string | undefined>; encoding: 'utf8'; timeout: number },
  ) => { status: number | null; stdout: string; stderr: string; error?: Error }
  existsSync: (path: string) => boolean
  resolve: (...paths: string[]) => string
  pathToFileURL: (path: string) => URL
}

async function loadNodeBuiltins(): Promise<NodeBuiltins> {
  const load = (name: string): Promise<Record<string, unknown>> => import(/* @vite-ignore */ name)
  const [childProcess, fs, path, url] = await Promise.all([
    load('node:child_process'),
    load('node:fs'),
    load('node:path'),
    load('node:url'),
  ])
  return {
    spawnSync: childProcess.spawnSync,
    existsSync: fs.existsSync,
    resolve: path.resolve,
    pathToFileURL: url.pathToFileURL,
  } as NodeBuiltins
}

const ORIGINAL_TZ = process.env.TZ

/** Vitest runs from the project root (where vite.config.ts lives). */
const PROJECT_ROOT = process.cwd()

const CHILD_SCRIPT = String.raw`
import { register } from 'node:module'
register(
  'data:text/javascript,' +
    encodeURIComponent(
      'export async function resolve(specifier, context, next) {' +
        ' if (specifier.startsWith(".") && !/\\.[cm]?[jt]sx?$/.test(specifier)) {' +
        '   return next(specifier + ".ts", context)' +
        ' }' +
        ' return next(specifier, context)' +
        '}',
    ),
)
const dates = await import(process.env.SQ_DATES_URL)
const { buildWeek } = await import(process.env.SQ_BUILD_WEEK_URL)
const input = JSON.parse(process.env.SQ_INPUT)
const jobsById = new Map(input.jobs.map((job) => [job.jobsId, job]))
const days = buildWeek(input.schedules, input.absences, new Set(input.publishedDates), jobsById, new Map(), '2026-11-17')
process.stdout.write(
  JSON.stringify({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    offsetMinutes: new Date(2026, 10, 17).getTimezoneOffset(),
    naiveParsedDay: new Date('2026-11-17').getDate(),
    weekStart: dates.weekStartOf('2026-11-17'),
    weekRange: dates.weekRange('2026-11-17'),
    nextDay: dates.addDays('2026-11-17', 1),
    previousWeek: dates.addWeeks('2026-11-17', -1),
    header: dates.formatWeekRange('2026-11-17'),
    lateEveningToday: dates.todayIso(new Date(2026, 10, 17, 23, 30)),
    dayLabels: {
      weekdayShort: dates.formatWeekdayShort('2026-11-30'),
      dayOfMonth: dates.formatDayOfMonth('2026-11-30'),
      weekdayLong: dates.formatWeekdayLong('2026-11-30'),
      monthDayYear: dates.formatMonthDayYear('2026-11-30'),
      weekdayMonthDay: dates.formatWeekdayMonthDay('2026-11-30'),
      fullDate: dates.formatFullDate('2026-11-30'),
      weekdayShortMonthDay: dates.formatWeekdayShortMonthDay('2026-11-30'),
    },
    dayPicker: {
      monthShort: [dates.formatMonthShort('2026-12-01'), dates.formatMonthShort('2027-01-01')],
      relative: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((date) =>
        dates.relativeDayLabel(date, '2026-12-01'),
      ),
    },
    days: days.map((day) => ({
      date: day.date,
      isPublished: day.isPublished,
      jobIds: day.jobs.map((job) => job.id),
      absenceIds: day.absences.map((absence) => absence.id),
    })),
  }),
)
`

/** "2026-11-30" must stay Monday the 30th in every label, never Sunday the 29th. */
const MONDAY_NOV_30_LABELS = {
  weekdayShort: 'Mon',
  dayOfMonth: '30',
  weekdayLong: 'Monday',
  monthDayYear: 'November 30, 2026',
  weekdayMonthDay: 'Monday, November 30',
  fullDate: 'Monday, November 30, 2026',
  weekdayShortMonthDay: 'Mon, Nov 30',
}

interface ChildResult {
  timeZone: string
  offsetMinutes: number
  naiveParsedDay: number
  weekStart: string
  weekRange: { from: string; to: string }
  nextDay: string
  previousWeek: string
  header: string
  lateEveningToday: string
  dayLabels: typeof MONDAY_NOV_30_LABELS
  dayPicker: { monthShort: string[]; relative: string[] }
  days: { date: string; isPublished: boolean; jobIds: number[]; absenceIds: number[] }[]
}

const job = makeJob({ jobsId: 157, number: '2559', name: 'Smith Residence' })
const schedules = [
  makeSchedule({ jobSchedulesId: 1, jobsId: 157, date: '2026-11-17', startTime: '23:30:00' }),
  makeSchedule({ jobSchedulesId: 2, jobsId: 157, date: '2026-11-15', startTime: '00:00:00' }),
  makeSchedule({ jobSchedulesId: 3, jobsId: 157, date: '2026-11-21' }),
  makeSchedule({ jobSchedulesId: 4, jobsId: 157, date: '2026-11-14' }),
  makeSchedule({ jobSchedulesId: 5, jobsId: 157, date: '2026-11-22' }),
]
const absences = [makeAbsence({ id: 9, employeesId: 33, date: '2026-11-17' })]

/** The whole week of Sun Nov 15 - Sat Nov 21, 2026 is published, spelled out (no date helpers). */
const PUBLISHED_DATES = ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21']

const EXPECTED_DAYS = [
  { date: '2026-11-15', isPublished: true, jobIds: [2], absenceIds: [] },
  { date: '2026-11-16', isPublished: true, jobIds: [], absenceIds: [] },
  { date: '2026-11-17', isPublished: true, jobIds: [1], absenceIds: [9] },
  { date: '2026-11-18', isPublished: true, jobIds: [], absenceIds: [] },
  { date: '2026-11-19', isPublished: true, jobIds: [], absenceIds: [] },
  { date: '2026-11-20', isPublished: true, jobIds: [], absenceIds: [] },
  { date: '2026-11-21', isPublished: true, jobIds: [3], absenceIds: [] },
]

async function runInChildProcess(timeZone: string): Promise<ChildResult> {
  const { spawnSync, existsSync, resolve, pathToFileURL } = await loadNodeBuiltins()
  expect(existsSync(resolve(PROJECT_ROOT, 'src/lib/dates.ts')), 'tests run from the project root').toBe(true)
  const child = spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', CHILD_SCRIPT],
    {
      cwd: PROJECT_ROOT,
      env: {
        ...process.env,
        TZ: timeZone,
        SQ_DATES_URL: pathToFileURL(resolve(PROJECT_ROOT, 'src/lib/dates.ts')).href,
        SQ_BUILD_WEEK_URL: pathToFileURL(resolve(PROJECT_ROOT, 'src/lib/buildWeek.ts')).href,
        SQ_INPUT: JSON.stringify({ jobs: [job], schedules, absences, publishedDates: PUBLISHED_DATES }),
      },
      encoding: 'utf8',
      timeout: 60_000,
    },
  )
  if (child.error) {
    throw child.error
  }
  expect(child.stderr, 'child process stderr').toBe('')
  expect(child.status, 'child process exit code').toBe(0)
  return JSON.parse(child.stdout) as ChildResult
}

describe('Preserve calendar dates, in a child process started with TZ=America/Chicago', () => {
  it(
    'Date near midnight UTC: "2026-11-17" appears on Tuesday, November 17, 2026',
    async () => {
      const result = await runInChildProcess('America/Chicago')

      // Proof that the child really ran behind UTC (CST is UTC-6 on Nov 17, 2026).
      expect(result.timeZone).toBe('America/Chicago')
      expect(result.offsetMinutes).toBe(360)
      expect(result.naiveParsedDay).toBe(16)

      // The entry dated 2026-11-17 is on the third day (Tuesday) of the Sun Nov 15 week.
      expect(result.days).toEqual(EXPECTED_DAYS)
      expect(result.weekStart).toBe('2026-11-15')
      expect(result.weekRange).toEqual({ from: '2026-11-15', to: '2026-11-21' })
      expect(result.nextDay).toBe('2026-11-18')
      expect(result.previousWeek).toBe('2026-11-10')
      expect(result.header).toBe('Nov 15 - Nov 21, 2026')
      expect(result.lateEveningToday).toBe('2026-11-17')
    },
    90_000,
  )

  it(
    'Day labels: "2026-11-30" stays Monday, November 30 in every format',
    async () => {
      const result = await runInChildProcess('America/Chicago')

      expect(result.timeZone).toBe('America/Chicago')
      expect(result.offsetMinutes).toBe(360)
      expect(result.dayLabels).toEqual(MONDAY_NOV_30_LABELS)
    },
    90_000,
  )

  it(
    'Day picker dates: month starts keep their month and relative labels around Dec 1, 2026',
    async () => {
      const result = await runInChildProcess('America/Chicago')

      expect(result.timeZone).toBe('America/Chicago')
      expect(result.offsetMinutes).toBe(360)
      // A shifted parse would read "Nov" / "Dec" for these month starts.
      expect(result.dayPicker.monthShort).toEqual(['Dec', 'Jan'])
      expect(result.dayPicker.relative).toEqual(['Yesterday', 'Today', 'Tomorrow', 'Thursday'])
    },
    90_000,
  )
})

describe('Preserve calendar dates, in-process under negative UTC offsets', () => {
  afterAll(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = ORIGINAL_TZ
    }
  })

  it.each([
    ['America/Chicago', 360],
    ['America/Los_Angeles', 480],
    ['America/Sao_Paulo', 180],
    ['Pacific/Honolulu', 600],
    ['Pacific/Pago_Pago', 660],
  ])('Date near midnight UTC: "2026-11-17" stays on Tuesday, Nov 17 in %s', (timeZone, offsetMinutes) => {
    process.env.TZ = timeZone

    // Proof that this worker now runs in the zone, behind UTC.
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)
    expect(new Date(2026, 10, 17).getTimezoneOffset()).toBe(offsetMinutes)
    expect(new Date('2026-11-17').getDate()).toBe(16)

    const days = buildWeek(schedules, absences, new Set(PUBLISHED_DATES), indexJobs([job]), indexEmployees([]), '2026-11-17')
    expect(
      days.map((day) => ({
        date: day.date,
        isPublished: day.isPublished,
        jobIds: day.jobs.map((entry) => entry.id),
        absenceIds: day.absences.map((absence) => absence.id),
      })),
    ).toEqual(EXPECTED_DAYS)

    expect(weekStartOf('2026-11-17')).toBe('2026-11-15')
    expect(weekRange('2026-11-17')).toEqual({ from: '2026-11-15', to: '2026-11-21' })
    expect(weekDays('2026-11-17')[2]).toBe('2026-11-17')
    expect(addDays('2026-11-17', 1)).toBe('2026-11-18')
    expect(addDays('2026-11-17', -1)).toBe('2026-11-16')
    expect(addWeeks('2026-11-17', 1)).toBe('2026-11-24')
    expect(formatWeekRange('2026-11-17')).toBe('Nov 15 - Nov 21, 2026')
    expect(todayIso(new Date(2026, 10, 17, 23, 30))).toBe('2026-11-17')
    expect(isToday('2026-11-17', new Date(2026, 10, 17, 23, 30))).toBe(true)
  })

  it('Opening the app on a Wednesday: Wed Dec 2, 2026 late evening in Chicago is the week of Nov 29 - Dec 5, 2026', () => {
    process.env.TZ = 'America/Chicago'
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Chicago')

    const today = todayIso(new Date(2026, 11, 2, 22, 0))

    expect(today).toBe('2026-12-02')
    expect(weekRange(today)).toEqual({ from: '2026-11-29', to: '2026-12-05' })
    expect(formatWeekRange(today)).toBe('Nov 29 - Dec 5, 2026')
  })

  it('Invalid URL parameters: URL dates are validated and normalized without shifting a day (America/Chicago)', () => {
    process.env.TZ = 'America/Chicago'
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Chicago')
    expect(new Date('2026-11-29').getDate()).toBe(28)

    expect(parseIsoDate('2026-11-29')).toBe('2026-11-29')
    expect(parseIsoDate('2026-12-31')).toBe('2026-12-31')
    expect(parseIsoDate('2027-01-01')).toBe('2027-01-01')
    expect(parseIsoDate('2026-03-08')).toBe('2026-03-08')
    expect(parseIsoDate('2026-11-01')).toBe('2026-11-01')
    expect(parseIsoDate('2026-02-30')).toBeNull()

    // A Sunday stays its own week; it must not slide back to the previous Saturday's week.
    expect(parseScheduleParams(new URLSearchParams('week=2026-11-29'), '2026-12-02').week).toBe('2026-11-29')
    expect(parseScheduleParams(new URLSearchParams('week=2026-12-02'), '2026-12-02').week).toBe('2026-11-29')
    expect(parseScheduleParams(new URLSearchParams('day=2026-12-06'), '2026-12-02')).toMatchObject({
      week: '2026-12-06',
      day: '2026-12-06',
    })
    expect(parseScheduleParams(new URLSearchParams(''), todayIso(new Date(2026, 11, 2, 22, 0))).week).toBe('2026-11-29')
  })

  it.each(['America/Chicago', 'Pacific/Honolulu'])(
    'Day labels: "2026-11-30" stays Monday, November 30 in every format (%s)',
    (timeZone) => {
      process.env.TZ = timeZone
      expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)
      expect(new Date('2026-11-30').getDate()).toBe(29)

      expect({
        weekdayShort: formatWeekdayShort('2026-11-30'),
        dayOfMonth: formatDayOfMonth('2026-11-30'),
        weekdayLong: formatWeekdayLong('2026-11-30'),
        monthDayYear: formatMonthDayYear('2026-11-30'),
        weekdayMonthDay: formatWeekdayMonthDay('2026-11-30'),
        fullDate: formatFullDate('2026-11-30'),
        weekdayShortMonthDay: formatWeekdayShortMonthDay('2026-11-30'),
      }).toEqual(MONDAY_NOV_30_LABELS)
    },
  )

  it.each(['America/Chicago', 'Pacific/Honolulu'])(
    'Day picker dates: month and relative labels do not shift a day (%s)',
    (timeZone) => {
      process.env.TZ = timeZone
      expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)
      // Proof of the trap: a naive parse of Dec 1 lands on Nov 30 here.
      expect(new Date('2026-12-01').getMonth()).toBe(10)

      expect(formatMonthShort('2026-12-01')).toBe('Dec')
      expect(formatMonthShort('2027-01-01')).toBe('Jan')
      expect(formatMonthShort('2026-11-23')).toBe('Nov')
      expect(relativeDayLabel('2026-11-30', '2026-12-01')).toBe('Yesterday')
      expect(relativeDayLabel('2026-12-01', '2026-12-01')).toBe('Today')
      expect(relativeDayLabel('2026-12-02', '2026-12-01')).toBe('Tomorrow')
      expect(relativeDayLabel('2026-12-03', '2026-12-01')).toBe('Thursday')
      expect(relativeDayLabel('2026-12-31', '2027-01-01')).toBe('Yesterday')
      expect(relativeDayLabel('2027-01-01', '2026-12-31')).toBe('Tomorrow')
      expect(relativeDayLabel('2026-12-23', '2026-12-21')).toBe('Wednesday')
    },
  )

  it('crosses the US DST changes without shifting dates (America/Chicago)', () => {
    process.env.TZ = 'America/Chicago'
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Chicago')

    expect(weekDays('2026-03-08')).toEqual([
      '2026-03-08',
      '2026-03-09',
      '2026-03-10',
      '2026-03-11',
      '2026-03-12',
      '2026-03-13',
      '2026-03-14',
    ])
    expect(weekRange('2026-11-04')).toEqual({ from: '2026-11-01', to: '2026-11-07' })
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02')
    expect(addWeeks('2026-10-25', 1)).toBe('2026-11-01')
    expect(addWeeks('2026-03-08', -1)).toBe('2026-03-01')
  })
})
