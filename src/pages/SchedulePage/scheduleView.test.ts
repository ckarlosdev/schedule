import { describe, expect, it } from 'vitest'
import type { Identity, Mode, SearchFilter } from '../../lib/schedule'
import { makeEmployee, makeJob } from '../../test/factories'
import { JOB_2402, JOB_2415, MONDAY_ABSENCES, WEEK, crew, makeDay, makeEntry } from '../../test/scheduleData'
import {
  emptyMessageOf,
  filterLabelOf,
  findEntry,
  highlightIsSelfOf,
  highlightOf,
  isMyWeek,
  scheduleView,
  type ScheduleViewInput,
} from './scheduleView'

/**
 * Pure view derivations of `SchedulePage` (tasks 10.4 / 10.5): my-schedule "My week mode",
 * "Unscheduled day", "Highlight the chosen employee"; schedule-search "Search filter takes
 * precedence over My week", "Visible and clearable active filter"; schedule-browsing "View state
 * in the URL" (entry lookup).
 */

const MARIA = makeEmployee({ employeesId: 206, firstName: 'Maria', lastName: 'Lopez' })
const DANIEL = makeEmployee({ employeesId: 208, firstName: 'Daniel', lastName: 'Smith' })
const EMPLOYEES = [MARIA, DANIEL]
const JOBS = [makeJob({ jobsId: 402, number: '2402' }), makeJob({ jobsId: 415, number: '2415' })]

const CHOSEN: Identity = { employeeId: 206 }
const SKIPPED: Identity = { skipped: true }
const JOB_FILTER: SearchFilter = { type: 'job', id: 402 }
const EMPLOYEE_FILTER: SearchFilter = { type: 'employee', id: 208 }

describe('findEntry', () => {
  it('finds the entry with that jobSchedulesId on any day of the week', () => {
    expect(findEntry(WEEK, 102)).toBe(JOB_2415)
    expect(findEntry(WEEK, 101)).toBe(JOB_2402)
  })

  it('finds an entry on a later day', () => {
    const later = makeEntry({ id: 300, date: '2026-12-05' })
    const days = [...WEEK.slice(0, 6), makeDay('2026-12-05', [later])]
    expect(findEntry(days, 300)).toBe(later)
  })

  it.each([
    ['an entry not in the week', WEEK, 999],
    ['no entry id', WEEK, null],
    ['days not loaded', undefined, 101],
  ])('returns undefined for %s', (_, days, entryId) => {
    expect(findEntry(days, entryId)).toBeUndefined()
  })
})

describe('filterLabelOf', () => {
  it.each<[string, SearchFilter | null, string | null]>([
    ['no filter', null, null],
    ['a job filter: "Job <number>"', JOB_FILTER, 'Job 2402'],
    ['an employee filter: "First Last"', EMPLOYEE_FILTER, 'Daniel Smith'],
    ['a job missing from the catalog: "Job #<id>"', { type: 'job', id: 157 }, 'Job #157'],
    ['an employee missing from the catalog: "Employee #<id>"', { type: 'employee', id: 33 }, 'Employee #33'],
  ])('%s', (_, filter, label) => {
    expect(filterLabelOf(filter, JOBS, EMPLOYEES)).toBe(label)
  })

  it('falls back while the catalogs are not loaded', () => {
    expect(filterLabelOf(JOB_FILTER, [], [])).toBe('Job #402')
    expect(filterLabelOf(EMPLOYEE_FILTER, [], [])).toBe('Employee #208')
  })

  it('matches a job by jobsId, not by its number', () => {
    expect(filterLabelOf({ type: 'job', id: 2402 }, JOBS, EMPLOYEES)).toBe('Job #2402')
  })
})

describe('isMyWeek and emptyMessageOf', () => {
  it.each<[string, Mode, Identity | null, SearchFilter | null, boolean, string]>([
    ['My week without a filter', 'mine', CHOSEN, null, true, 'Not scheduled'],
    ['Everyone with a chosen employee', 'everyone', CHOSEN, null, false, 'No jobs'],
    ['My week under a job filter', 'mine', CHOSEN, JOB_FILTER, false, 'No jobs'],
    ['My week under an employee filter', 'mine', CHOSEN, EMPLOYEE_FILTER, false, 'No jobs'],
    ['a skipped identity', 'mine', SKIPPED, null, false, 'No jobs'],
    ['no identity', 'mine', null, null, false, 'No jobs'],
  ])('%s', (_, mode, identity, filter, myWeek, message) => {
    expect(isMyWeek(mode, identity, filter)).toBe(myWeek)
    expect(emptyMessageOf(mode, identity, filter)).toBe(message)
  })
})

describe('highlightOf and highlightIsSelfOf', () => {
  it.each<[string, SearchFilter | null, typeof MARIA | null, number | null, boolean]>([
    ['the chosen employee without a filter', null, MARIA, 206, true],
    ['the chosen employee under a job filter', JOB_FILTER, MARIA, 206, true],
    ['the employee filter, not the chosen one (Maria chosen, filter Daniel)', EMPLOYEE_FILTER, MARIA, 208, false],
    ['the employee filter on the chosen employee', { type: 'employee', id: 206 }, MARIA, 206, true],
    ['the employee filter without a chosen employee', EMPLOYEE_FILTER, null, 208, false],
    ['nobody without a filter or a chosen employee', null, null, null, false],
    ['nobody under a job filter without a chosen employee', JOB_FILTER, null, null, false],
  ])('highlights %s', (_, filter, employee, highlight, isSelf) => {
    const highlighted = highlightOf(filter, employee)
    expect(highlighted).toBe(highlight)
    expect(highlightIsSelfOf(highlighted, employee)).toBe(isSelf)
  })
})

describe('scheduleView', () => {
  /** Maria (206) on 2402 on Monday; Daniel (208) on 2415 on Monday; Maria "Off" on Thursday. */
  const MONDAY_2402 = makeEntry({ id: 5001, jobsId: 102, number: '2402', date: '2026-11-30', crew: [crew(206, 'Maria Lopez')] })
  const MONDAY_2415 = makeEntry({ id: 5002, jobsId: 115, number: '2415', date: '2026-11-30', crew: [crew(208, 'Daniel Smith')] })
  const MARIA_OFF = { ...MONDAY_ABSENCES[0]!, id: 801, employeeId: 206, employeeName: 'Maria Lopez', type: 'Off' }
  const DAYS = [
    makeDay('2026-11-29'),
    makeDay('2026-11-30', [MONDAY_2402, MONDAY_2415]),
    makeDay('2026-12-01'),
    makeDay('2026-12-02'),
    makeDay('2026-12-03', [], [MARIA_OFF]),
    makeDay('2026-12-04'),
    makeDay('2026-12-05'),
  ]

  function input(overrides: Partial<ScheduleViewInput> = {}): ScheduleViewInput {
    return {
      days: DAYS,
      mode: 'mine',
      identity: CHOSEN,
      employee: MARIA,
      searchFilter: null,
      entryId: null,
      jobs: [makeJob({ jobsId: 102, number: '2402' }), makeJob({ jobsId: 115, number: '2415' })],
      employees: EMPLOYEES,
      ...overrides,
    }
  }

  it('My week: only the chosen employee\'s jobs, "Not scheduled", absences hide the empty message, "(you)"', () => {
    const view = scheduleView(input())
    expect(view.visibleDays).toHaveLength(7)
    expect(view.visibleDays![1]!.jobs.map((job) => job.number)).toEqual(['2402'])
    expect(view.visibleDays![4]!.absences.map((absence) => absence.employeeId)).toEqual([206])
    expect(view.emptyMessage).toBe('Not scheduled')
    expect(view.hideEmptyWithAbsences).toBe(true)
    expect(view.highlightEmployeeId).toBe(206)
    expect(view.highlightIsSelf).toBe(true)
    expect(view.employeeName).toBe('Maria Lopez')
    expect(view.filterLabel).toBeNull()
  })

  it('Everyone: every job, "No jobs", the empty message is not hidden, the chosen employee still highlighted', () => {
    const view = scheduleView(input({ mode: 'everyone' }))
    expect(view.visibleDays![1]!.jobs.map((job) => job.number)).toEqual(['2402', '2415'])
    expect(view.emptyMessage).toBe('No jobs')
    expect(view.hideEmptyWithAbsences).toBe(false)
    expect(view.highlightEmployeeId).toBe(206)
    expect(view.highlightIsSelf).toBe(true)
  })

  it('Searching while in My week: a job filter applies to the full schedule and reads "Job 2415"', () => {
    const view = scheduleView(input({ searchFilter: { type: 'job', id: 115 } }))
    expect(view.visibleDays![1]!.jobs.map((job) => job.number)).toEqual(['2415'])
    expect(view.visibleDays!.every((day) => day.absences.length === 0)).toBe(true)
    expect(view.emptyMessage).toBe('No jobs')
    expect(view.hideEmptyWithAbsences).toBe(false)
    expect(view.filterLabel).toBe('Job 2415')
  })

  it('an employee filter for someone else highlights them without "(you)"', () => {
    const view = scheduleView(input({ searchFilter: EMPLOYEE_FILTER }))
    expect(view.visibleDays![1]!.jobs.map((job) => job.number)).toEqual(['2415'])
    expect(view.highlightEmployeeId).toBe(208)
    expect(view.highlightIsSelf).toBe(false)
    expect(view.filterLabel).toBe('Daniel Smith')
    expect(view.emptyMessage).toBe('No jobs')
  })

  it('looks the open entry up in the unfiltered week (a shared link opens under My week)', () => {
    const view = scheduleView(input({ entryId: 5002 }))
    expect(view.visibleDays![1]!.jobs.map((job) => job.id)).toEqual([5001])
    expect(view.openEntry).toBe(MONDAY_2415)
  })

  it('ignores an entry that is not in the displayed week', () => {
    expect(scheduleView(input({ entryId: 9 })).openEntry).toBeUndefined()
  })

  it('has no visible days while the week is loading', () => {
    const view = scheduleView(input({ days: undefined, entryId: 5001 }))
    expect(view.visibleDays).toBeUndefined()
    expect(view.openEntry).toBeUndefined()
  })

  it('without a chosen employee: no highlight, no name, "No jobs"', () => {
    const view = scheduleView(input({ identity: SKIPPED, employee: null, mode: 'everyone' }))
    expect(view.highlightEmployeeId).toBeNull()
    expect(view.highlightIsSelf).toBe(false)
    expect(view.employeeName).toBeNull()
    expect(view.emptyMessage).toBe('No jobs')
    expect(view.hideEmptyWithAbsences).toBe(false)
  })
})
