import { parseIsoDate, weekStartOf, type IsoDate } from './dates'
import type { SearchFilter } from './schedule'

/**
 * The view state held in the URL search parameters (design.md Decision 5), after validation.
 * Invalid values are dropped silently; whether an `entry` exists in the week is checked later.
 */
export interface ScheduleParams {
  /** Sunday of the displayed week (always normalized). */
  week: IsoDate
  /** Selected day, always inside `week`. */
  day: IsoDate | null
  /** Open schedule entry (`jobSchedulesId`); format-checked only. */
  entry: number | null
  /** Active search filter, from `job` or `employee` (`job` wins when both are present). */
  searchFilter: SearchFilter | null
}

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/

/** A positive safe integer written in plain decimal ("1", "157"), or `null`. */
export function parsePositiveInteger(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || !POSITIVE_INTEGER_PATTERN.test(value)) {
    return null
  }
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : null
}

/**
 * Pure: reads and validates the schedule parameters.
 * - `week` is normalized to its Sunday. When missing or invalid it comes from a valid `day`, or
 *   else from `today`.
 * - `day` is kept only when valid and inside the week; a valid `week` wins over a `day` outside it.
 * - `entry`, `job` and `employee` must be positive integers. `job` wins over `employee`.
 */
export function parseScheduleParams(searchParams: URLSearchParams, today: IsoDate): ScheduleParams {
  const week = parseIsoDate(searchParams.get('week'))
  const day = parseIsoDate(searchParams.get('day'))

  let resolvedWeek: IsoDate
  let resolvedDay: IsoDate | null = null
  if (week) {
    resolvedWeek = weekStartOf(week)
    if (day && weekStartOf(day) === resolvedWeek) {
      resolvedDay = day
    }
  } else if (day) {
    resolvedWeek = weekStartOf(day)
    resolvedDay = day
  } else {
    resolvedWeek = weekStartOf(today)
  }

  const job = parsePositiveInteger(searchParams.get('job'))
  const employee = parsePositiveInteger(searchParams.get('employee'))
  let searchFilter: SearchFilter | null = null
  if (job !== null) {
    searchFilter = { type: 'job', id: job }
  } else if (employee !== null) {
    searchFilter = { type: 'employee', id: employee }
  }

  return {
    week: resolvedWeek,
    day: resolvedDay,
    entry: parsePositiveInteger(searchParams.get('entry')),
    searchFilter,
  }
}

/**
 * True when the URL names its week, through a valid `week` or a valid `day`. Otherwise the URL
 * means "the current week" and its canonical form leaves `week` out.
 */
export function hasExplicitWeek(searchParams: URLSearchParams): boolean {
  return (
    parseIsoDate(searchParams.get('week')) !== null || parseIsoDate(searchParams.get('day')) !== null
  )
}

export interface SerializeOptions {
  /** Write the `week` parameter (default true). Leave it out to mean "the current week". */
  includeWeek?: boolean
}

/** Pure: the parameters in their stable order (`week`, `day`, `entry`, `job` | `employee`). */
export function serializeScheduleParams(
  params: ScheduleParams,
  { includeWeek = true }: SerializeOptions = {},
): URLSearchParams {
  const searchParams = new URLSearchParams()
  if (includeWeek) {
    searchParams.set('week', params.week)
  }
  if (params.day !== null) {
    searchParams.set('day', params.day)
  }
  if (params.entry !== null) {
    searchParams.set('entry', String(params.entry))
  }
  if (params.searchFilter) {
    searchParams.set(params.searchFilter.type, String(params.searchFilter.id))
  }
  return searchParams
}

/** A `location.search` string: "" when there are no parameters, otherwise "?a=b&...". */
export function toSearchString(searchParams: URLSearchParams): string {
  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

/**
 * Pure: the canonical `location.search` for a URL. Invalid values are dropped, `week` is
 * normalized to its Sunday, the order is stable, and `week` is left out when the URL does not
 * name one. Canonicalizing a canonical string returns it unchanged.
 */
export function canonicalScheduleSearch(searchParams: URLSearchParams, today: IsoDate): string {
  const params = parseScheduleParams(searchParams, today)
  return toSearchString(serializeScheduleParams(params, { includeWeek: hasExplicitWeek(searchParams) }))
}

/** Pure: a comparison key for two views, with the week always explicit. */
export function scheduleParamsKey(params: ScheduleParams): string {
  return serializeScheduleParams(params).toString()
}
