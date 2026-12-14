import type { Employee, Job } from '../api/types'

export const SEARCH_RESULT_LIMIT = 5

export interface CatalogSearchResult {
  jobs: Job[]
  employees: Employee[]
}

function takeMatches<T>(items: readonly T[], matches: (item: T) => boolean): T[] {
  const result: T[] = []
  for (const item of items) {
    if (result.length >= SEARCH_RESULT_LIMIT) {
      break
    }
    if (matches(item)) {
      result.push(item)
    }
  }
  return result
}

/** Trims the query, collapses inner whitespace runs to one space and lowercases it. */
function normalizeQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Case-insensitive substring test against an already normalized needle. */
function containsNeedle(value: string, needle: string): boolean {
  return value.toLowerCase().includes(needle)
}

function isActive(employee: Employee): boolean {
  return employee.status === 'Active'
}

/**
 * Whether an employee matches a normalized needle: `firstName`, `lastName` or the full name
 * `"firstName lastName"` (never `legalName`, which holds the employing company). Status is not checked.
 */
function employeeMatches(employee: Employee, needle: string): boolean {
  return (
    containsNeedle(employee.firstName, needle) ||
    containsNeedle(employee.lastName, needle) ||
    containsNeedle(`${employee.firstName} ${employee.lastName}`, needle)
  )
}

/** By first name, then last name. */
function compareByName(a: Employee, b: Employee): number {
  return a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName)
}

/**
 * Pure: case-insensitive substring search over the catalogs (design.md Decision 10).
 * Jobs match on `number` or `name`; Active employees match on `firstName`, `lastName` or the
 * full name `"firstName lastName"` (never `legalName`, which holds the employing company).
 * At most 5 per group, in catalog order. An empty or blank query returns no results.
 */
export function searchCatalog(
  query: string,
  jobs: readonly Job[],
  employees: readonly Employee[],
): CatalogSearchResult {
  const needle = normalizeQuery(query)
  if (needle === '') {
    return { jobs: [], employees: [] }
  }
  return {
    jobs: takeMatches(jobs, (job) => containsNeedle(job.number, needle) || containsNeedle(job.name, needle)),
    employees: takeMatches(employees, (employee) => isActive(employee) && employeeMatches(employee, needle)),
  }
}

/**
 * Pure: the "Who are you?" picker list. Active employees whose `firstName`, `lastName` or full name
 * contains the query, ignoring case, with the same matching as `searchCatalog` but without a cap.
 * Sorted by first name, then last name. An empty or blank query returns every Active employee.
 */
export function matchActiveEmployees(query: string, employees: readonly Employee[]): Employee[] {
  const needle = normalizeQuery(query)
  return employees
    .filter((employee) => isActive(employee) && (needle === '' || employeeMatches(employee, needle)))
    .sort(compareByName)
}
