import {
  addDays as addDaysToDate,
  addWeeks as addWeeksToDate,
  format,
  isValid,
  parseISO,
  startOfWeek,
} from 'date-fns'

/**
 * A calendar date as a `YYYY-MM-DD` string. Dates stay in this form in data and URLs and are
 * parsed only for arithmetic and formatting, with `parseISO` (local midnight). Never use
 * `new Date("YYYY-MM-DD")`: it parses as UTC and shifts the day in negative time zones.
 */
export type IsoDate = string

/** Inclusive date range, as sent in the `from` / `to` query parameters. */
export interface DateRange {
  from: IsoDate
  to: IsoDate
}

const WEEK_OPTIONS = { weekStartsOn: 0 } as const

/** Formats a local `Date` as its calendar date. */
export function toIsoDate(date: Date): IsoDate {
  return format(date, 'yyyy-MM-dd')
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validates untrusted input (e.g. a URL parameter) as a calendar date. Only the strict
 * `YYYY-MM-DD` form of a real date is accepted: "2026-02-30", "2026-13-01", "2026-1-5" and "abc"
 * return `null`. The round trip rejects dates that `parseISO` would roll over or reinterpret.
 */
export function parseIsoDate(value: string | null | undefined): IsoDate | null {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) {
    return null
  }
  const date = parseISO(value)
  if (!isValid(date) || toIsoDate(date) !== value) {
    return null
  }
  return value
}

/** Today's calendar date in the local time zone. */
export function todayIso(now: Date = new Date()): IsoDate {
  return toIsoDate(now)
}

/** The Sunday of the week (Sunday to Saturday) that contains `date`. */
export function weekStartOf(date: IsoDate): IsoDate {
  return toIsoDate(startOfWeek(parseISO(date), WEEK_OPTIONS))
}

/** Inclusive Sunday-to-Saturday range of the week that contains `weekStart`. */
export function weekRange(weekStart: IsoDate): DateRange {
  const from = weekStartOf(weekStart)
  return { from, to: addDays(from, 6) }
}

/** The seven dates, Sunday to Saturday, of the week that contains `weekStart`. */
export function weekDays(weekStart: IsoDate): IsoDate[] {
  const from = weekStartOf(weekStart)
  return Array.from({ length: 7 }, (_, index) => addDays(from, index))
}

export function addDays(date: IsoDate, amount: number): IsoDate {
  return toIsoDate(addDaysToDate(parseISO(date), amount))
}

export function addWeeks(date: IsoDate, amount: number): IsoDate {
  return toIsoDate(addWeeksToDate(parseISO(date), amount))
}

export function isToday(date: IsoDate, now: Date = new Date()): boolean {
  return date === todayIso(now)
}

const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/

/**
 * Formats an `HH:mm:ss` (or `HH:mm`) time in 12-hour format: "08:30:00" -> "8:30 AM",
 * "13:05:00" -> "1:05 PM". Input that cannot be parsed is returned unchanged.
 */
export function formatTime(time: string): string {
  const match = TIME_PATTERN.exec(time.trim())
  if (!match) {
    return time
  }
  const hours = Number(match[1])
  const minutes = match[2] ?? ''
  if (hours > 23 || Number(minutes) > 59) {
    return time
  }
  const period = hours < 12 ? 'AM' : 'PM'
  const displayHours = hours % 12 === 0 ? 12 : hours % 12
  return `${displayHours}:${minutes} ${period}`
}

/** Short weekday: "2026-11-30" -> "Mon". */
export function formatWeekdayShort(date: IsoDate): string {
  return format(parseISO(date), 'EEE')
}

/** Day of the month without padding: "2026-11-30" -> "30", "2026-12-01" -> "1". */
export function formatDayOfMonth(date: IsoDate): string {
  return format(parseISO(date), 'd')
}

/** Full weekday: "2026-11-30" -> "Monday". */
export function formatWeekdayLong(date: IsoDate): string {
  return format(parseISO(date), 'EEEE')
}

/** Short month: "2026-12-21" -> "Dec" (the day picker's tiles). */
export function formatMonthShort(date: IsoDate): string {
  return format(parseISO(date), 'MMM')
}

/**
 * The day picker's tile label for `date`, relative to `today`: "Yesterday", "Today" or "Tomorrow"
 * for the day before, the day itself and the day after, and otherwise the full weekday
 * ("Wednesday"). Compares `YYYY-MM-DD` strings built with `addDays`, never `Date` objects, so month
 * and year boundaries need no special case.
 */
export function relativeDayLabel(date: IsoDate, today: IsoDate): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return formatWeekdayLong(date)
}

/** "2026-12-21" -> "Mon, Dec 21" (the header's day navigator on phones). */
export function formatWeekdayShortMonthDay(date: IsoDate): string {
  return format(parseISO(date), 'EEE, MMM d')
}

/** "2026-11-30" -> "November 30, 2026". */
export function formatMonthDayYear(date: IsoDate): string {
  return format(parseISO(date), 'MMMM d, yyyy')
}

/** "2026-11-30" -> "Monday, November 30" (accessible names of day rows and columns). */
export function formatWeekdayMonthDay(date: IsoDate): string {
  return format(parseISO(date), 'EEEE, MMMM d')
}

/** "2026-11-30" -> "Monday, November 30, 2026" (job detail). */
export function formatFullDate(date: IsoDate): string {
  return format(parseISO(date), 'EEEE, MMMM d, yyyy')
}

/**
 * Header label for the week that contains `weekStart`:
 * "Nov 29 - Dec 5, 2026", "Dec 6 - Dec 12, 2026", or across years "Dec 27, 2026 - Jan 2, 2027".
 */
export function formatWeekRange(weekStart: IsoDate): string {
  const { from, to } = weekRange(weekStart)
  const start = parseISO(from)
  const end = parseISO(to)
  if (start.getFullYear() === end.getFullYear()) {
    return `${format(start, 'MMM d')} - ${format(end, 'MMM d, yyyy')}`
  }
  return `${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`
}
