import type { AbsenceResponse, Employee, Job, PublishedDayResponse, ScheduleResponse } from '../api/types'
import { addDays } from '../lib/dates'

/**
 * Builders for API response records with sensible defaults, so each test spells out only the
 * fields its scenario is about. Shapes follow `src/api/types.ts` (design.md, Context).
 */

export function makeJob(overrides: Partial<Job> & Pick<Job, 'jobsId'>): Job {
  return {
    number: String(overrides.jobsId),
    type: 'Residential',
    name: `Job ${overrides.jobsId}`,
    address: `${overrides.jobsId} Main St, Springfield`,
    contractor: 'Acme Builders',
    contact: 'Pat Contact',
    status: 'Active',
    user: 'admin',
    ...overrides,
  }
}

export function makeEmployee(overrides: Partial<Employee> & Pick<Employee, 'employeesId'>): Employee {
  return {
    legalName: 'HM Brandt LLC',
    employeeNumber: `E${overrides.employeesId}`,
    firstName: `First${overrides.employeesId}`,
    lastName: `Last${overrides.employeesId}`,
    status: 'Active',
    title: 'Labor',
    user: 'admin',
    ...overrides,
  }
}

export function makeSchedule(
  overrides: Partial<ScheduleResponse> & Pick<ScheduleResponse, 'jobSchedulesId' | 'jobsId' | 'date'>,
): ScheduleResponse {
  return {
    startTime: '07:00:00',
    scheduleComment: '',
    employeesIds: [],
    created_at: '2026-11-01T12:00:00.000Z',
    updated_at: '2026-11-01T12:00:00.000Z',
    ...overrides,
  }
}

export function makeAbsence(
  overrides: Partial<AbsenceResponse> & Pick<AbsenceResponse, 'id' | 'employeesId' | 'date'>,
): AbsenceResponse {
  return {
    absenceType: 'Off',
    absenceComment: '',
    ...overrides,
  }
}

/** A published day, published by the office at 18:00 the evening before (like the mock fixture). */
export function makePublishedDay(
  date: string,
  overrides: Partial<Omit<PublishedDayResponse, 'date'>> = {},
): PublishedDayResponse {
  return { date, publishedAt: `${addDays(date, -1)}T18:00:00`, publishedBy: 'office', ...overrides }
}
