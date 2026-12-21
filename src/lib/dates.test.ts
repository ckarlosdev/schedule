import { describe, expect, it } from 'vitest'
import {
  addDays,
  addWeeks,
  formatDayOfMonth,
  formatFullDate,
  formatMonthDayYear,
  formatMonthShort,
  formatTime,
  formatWeekdayLong,
  formatWeekdayMonthDay,
  formatWeekdayShort,
  formatWeekdayShortMonthDay,
  formatWeekRange,
  isToday,
  parseIsoDate,
  relativeDayLabel,
  todayIso,
  toIsoDate,
  weekDays,
  weekRange,
  weekStartOf,
} from './dates'

/**
 * Pure date helpers on YYYY-MM-DD strings (design.md Decision 4). These cases run in the
 * machine's time zone; `timezone.test.ts` repeats the date-shift-sensitive ones under
 * negative-UTC-offset time zones.
 */

describe('Sunday-to-Saturday week', () => {
  it('Opening the app on a Wednesday: Wed Dec 2, 2026 belongs to the week of Sun Nov 29 - Sat Dec 5, 2026', () => {
    const today = todayIso(new Date(2026, 11, 2, 9, 30))

    expect(today).toBe('2026-12-02')
    expect(weekStartOf(today)).toBe('2026-11-29')
    expect(weekRange(today)).toEqual({ from: '2026-11-29', to: '2026-12-05' })
    expect(weekDays(today)).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
    expect(formatWeekRange(today)).toBe('Nov 29 - Dec 5, 2026')
  })

  it.each([
    ['Sunday (itself)', '2026-11-29', '2026-11-29'],
    ['Monday', '2026-11-30', '2026-11-29'],
    ['Wednesday', '2026-12-02', '2026-11-29'],
    ['Saturday', '2026-12-05', '2026-11-29'],
    ['the next Sunday', '2026-12-06', '2026-12-06'],
    ['a Tuesday (Nov 17)', '2026-11-17', '2026-11-15'],
    ['a Friday across the year boundary', '2027-01-01', '2026-12-27'],
    ['a Monday in a leap-year February', '2028-02-28', '2028-02-27'],
    ['the US DST-end week (Nov 1, 2026)', '2026-11-03', '2026-11-01'],
    ['the US DST-start week (Mar 8, 2026)', '2026-03-10', '2026-03-08'],
  ])('weekStartOf: %s %s -> %s', (_label, date, sunday) => {
    expect(weekStartOf(date)).toBe(sunday)
  })

  it.each([
    ['2026-11-29', { from: '2026-11-29', to: '2026-12-05' }],
    ['2026-12-05', { from: '2026-11-29', to: '2026-12-05' }],
    ['2026-12-06', { from: '2026-12-06', to: '2026-12-12' }],
    ['2026-12-30', { from: '2026-12-27', to: '2027-01-02' }],
    ['2026-11-03', { from: '2026-11-01', to: '2026-11-07' }],
  ])('weekRange(%s) is the inclusive Sunday-to-Saturday range %j', (date, range) => {
    expect(weekRange(date)).toEqual(range)
  })

  it('weekDays returns seven consecutive dates from Sunday, across a year boundary', () => {
    expect(weekDays('2027-01-01')).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
  })

  it('weekDays covers a DST change without skipping or repeating a date', () => {
    expect(weekDays('2026-03-08')).toEqual([
      '2026-03-08',
      '2026-03-09',
      '2026-03-10',
      '2026-03-11',
      '2026-03-12',
      '2026-03-13',
      '2026-03-14',
    ])
  })
})

describe('Week navigation', () => {
  it('Next week: from Nov 29 - Dec 5, 2026, the next week is Dec 6 - Dec 12, 2026 and the header reads that range', () => {
    const next = addWeeks('2026-11-29', 1)

    expect(next).toBe('2026-12-06')
    expect(weekRange(next)).toEqual({ from: '2026-12-06', to: '2026-12-12' })
    expect(formatWeekRange(next)).toBe('Dec 6 - Dec 12, 2026')
  })

  it.each([
    ['2026-11-29', 1, '2026-12-06'],
    ['2026-11-29', -1, '2026-11-22'],
    ['2026-12-27', 1, '2027-01-03'],
    ['2027-01-03', -1, '2026-12-27'],
    ['2026-03-01', 1, '2026-03-08'],
    ['2026-03-08', 1, '2026-03-15'],
    ['2026-11-01', -1, '2026-10-25'],
    ['2026-11-29', 0, '2026-11-29'],
  ])('addWeeks(%s, %i) -> %s', (date, amount, expected) => {
    expect(addWeeks(date, amount)).toBe(expected)
  })

  it.each([
    ['2026-12-05', 1, '2026-12-06'],
    ['2026-11-30', 1, '2026-12-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2026-03-07', 1, '2026-03-08'],
    ['2026-03-08', 1, '2026-03-09'],
    ['2026-10-31', 1, '2026-11-01'],
    ['2026-11-01', 1, '2026-11-02'],
    ['2026-11-29', 6, '2026-12-05'],
    ['2026-11-29', 0, '2026-11-29'],
  ])('addDays(%s, %i) -> %s', (date, amount, expected) => {
    expect(addDays(date, amount)).toBe(expected)
  })
})

describe('Display start times in 12-hour format', () => {
  it('Morning start time: "08:30:00" is displayed as "8:30 AM"', () => {
    expect(formatTime('08:30:00')).toBe('8:30 AM')
  })

  it.each([
    ['00:00:00', '12:00 AM'],
    ['00:15:00', '12:15 AM'],
    ['07:00:00', '7:00 AM'],
    ['11:59:59', '11:59 AM'],
    ['12:00:00', '12:00 PM'],
    ['12:30:00', '12:30 PM'],
    ['13:05:00', '1:05 PM'],
    ['23:59:00', '11:59 PM'],
    ['08:30', '8:30 AM'],
    ['8:30:00', '8:30 AM'],
  ])('formatTime(%j) -> %j', (time, expected) => {
    expect(formatTime(time)).toBe(expected)
  })

  it.each(['', 'not a time', '24:00:00', '12:60:00', '8', '08-30-00'])(
    'returns unparseable input %j unchanged',
    (time) => {
      expect(formatTime(time)).toBe(time)
    },
  )
})

describe('Invalid URL parameters: parseIsoDate accepts only strict YYYY-MM-DD real dates', () => {
  it.each([
    '2026-11-29',
    '2026-12-02',
    '2026-12-31',
    '2027-01-01',
    '2028-02-29',
    '2026-03-08',
    '2026-11-01',
    '0001-01-01',
  ])('accepts %j and returns it unchanged', (value) => {
    expect(parseIsoDate(value)).toBe(value)
  })

  it.each([
    ['a word', 'garbage'],
    ['an impossible day (Feb 30)', '2026-02-30'],
    ['Feb 29 in a non-leap year', '2026-02-29'],
    ['an impossible month (13)', '2026-13-01'],
    ['month 00', '2026-00-10'],
    ['day 00', '2026-12-00'],
    ['day 32', '2026-12-32'],
    ['Apr 31', '2026-04-31'],
    ['unpadded month and day', '2026-1-5'],
    ['an unpadded day', '2026-12-2'],
    ['a two-digit year', '26-12-02'],
    ['a five-digit year', '20261-12-02'],
    ['a date-time', '2026-12-02T00:00:00'],
    ['a trailing space', '2026-12-02 '],
    ['a leading space', ' 2026-12-02'],
    ['slashes', '2026/12/02'],
    ['a compact date', '20261202'],
    ['a year-month only', '2026-12'],
    ['an ISO week date', '2026-W49'],
    ['an empty string', ''],
  ])('rejects %s (%j)', (_label, value) => {
    expect(parseIsoDate(value)).toBeNull()
  })

  it('rejects null and undefined (a missing parameter)', () => {
    expect(parseIsoDate(null)).toBeNull()
    expect(parseIsoDate(undefined)).toBeNull()
  })
})

describe('Header range label', () => {
  it.each([
    ['2026-11-29', 'Nov 29 - Dec 5, 2026'],
    ['2026-12-02', 'Nov 29 - Dec 5, 2026'],
    ['2026-12-06', 'Dec 6 - Dec 12, 2026'],
    ['2026-12-27', 'Dec 27, 2026 - Jan 2, 2027'],
    ['2027-01-01', 'Dec 27, 2026 - Jan 2, 2027'],
    ['2027-01-03', 'Jan 3 - Jan 9, 2027'],
  ])('formatWeekRange(%s) -> %j', (date, label) => {
    expect(formatWeekRange(date)).toBe(label)
  })
})

describe('Day labels (rows, columns, agenda and job detail)', () => {
  it.each([
    ['2026-11-29', 'Sun', '29', 'Sunday', 'November 29, 2026', 'Sunday, November 29', 'Sunday, November 29, 2026'],
    ['2026-11-30', 'Mon', '30', 'Monday', 'November 30, 2026', 'Monday, November 30', 'Monday, November 30, 2026'],
    ['2026-12-01', 'Tue', '1', 'Tuesday', 'December 1, 2026', 'Tuesday, December 1', 'Tuesday, December 1, 2026'],
    ['2026-12-05', 'Sat', '5', 'Saturday', 'December 5, 2026', 'Saturday, December 5', 'Saturday, December 5, 2026'],
    ['2027-01-01', 'Fri', '1', 'Friday', 'January 1, 2027', 'Friday, January 1', 'Friday, January 1, 2027'],
    ['2028-02-29', 'Tue', '29', 'Tuesday', 'February 29, 2028', 'Tuesday, February 29', 'Tuesday, February 29, 2028'],
    ['2026-03-08', 'Sun', '8', 'Sunday', 'March 8, 2026', 'Sunday, March 8', 'Sunday, March 8, 2026'],
    ['2026-11-01', 'Sun', '1', 'Sunday', 'November 1, 2026', 'Sunday, November 1', 'Sunday, November 1, 2026'],
  ])('%s -> %j / %j / %j / %j / %j / %j', (date, short, dayOfMonth, long, monthDayYear, weekdayMonthDay, full) => {
    expect(formatWeekdayShort(date)).toBe(short)
    expect(formatDayOfMonth(date)).toBe(dayOfMonth)
    expect(formatWeekdayLong(date)).toBe(long)
    expect(formatMonthDayYear(date)).toBe(monthDayYear)
    expect(formatWeekdayMonthDay(date)).toBe(weekdayMonthDay)
    expect(formatFullDate(date)).toBe(full)
  })
})

// Phone day view (change quieter-start-and-day-nav): the header's day navigator label.
describe('Day navigator label: formatWeekdayShortMonthDay', () => {
  it.each([
    ['2026-12-21', 'Mon, Dec 21'],
    ['2026-11-29', 'Sun, Nov 29'],
    ['2026-12-05', 'Sat, Dec 5'],
    ['2026-12-06', 'Sun, Dec 6'],
    ['2027-01-01', 'Fri, Jan 1'],
    ['2028-02-29', 'Tue, Feb 29'],
    ['2026-03-08', 'Sun, Mar 8'],
    ['2026-11-01', 'Sun, Nov 1'],
  ])('%s -> %j', (date, label) => {
    expect(formatWeekdayShortMonthDay(date)).toBe(label)
  })
})

// Day picker tiles (change phone-start-day-picker, design.md Decision 3).
describe('Day picker dates: formatMonthShort', () => {
  it.each([
    ['2026-12-21', 'Dec'],
    ['2026-12-01', 'Dec'],
    ['2026-12-31', 'Dec'],
    ['2026-11-23', 'Nov'],
    ['2026-11-30', 'Nov'],
    ['2027-01-01', 'Jan'],
    ['2027-01-18', 'Jan'],
    ['2028-02-29', 'Feb'],
    ['2026-03-08', 'Mar'],
    ['2026-11-01', 'Nov'],
  ])('%s -> %j', (date, month) => {
    expect(formatMonthShort(date)).toBe(month)
  })
})

describe('Day picker dates: relativeDayLabel', () => {
  it('Three days in the center: on Monday, December 21, 2026 the tiles read Yesterday / Today / Tomorrow', () => {
    expect(relativeDayLabel('2026-12-20', '2026-12-21')).toBe('Yesterday')
    expect(relativeDayLabel('2026-12-21', '2026-12-21')).toBe('Today')
    expect(relativeDayLabel('2026-12-22', '2026-12-21')).toBe('Tomorrow')
  })

  it('Swiping to later / earlier dates: Dec 23 is "Wednesday" and Dec 19 is "Saturday"', () => {
    expect(relativeDayLabel('2026-12-23', '2026-12-21')).toBe('Wednesday')
    expect(relativeDayLabel('2026-12-19', '2026-12-21')).toBe('Saturday')
  })

  it.each([
    // [case, date, today, label]
    ['-2 days', '2026-12-19', '2026-12-21', 'Saturday'],
    ['+2 days', '2026-12-23', '2026-12-21', 'Wednesday'],
    ['+3 days', '2026-12-24', '2026-12-21', 'Thursday'],
    ['the same weekday a week later', '2026-12-28', '2026-12-21', 'Monday'],
    ['the same weekday a week earlier', '2026-12-14', '2026-12-21', 'Monday'],
    ['the range start (-28)', '2026-11-23', '2026-12-21', 'Monday'],
    ['the range end (+28)', '2027-01-18', '2026-12-21', 'Monday'],
    ['the same day of the month, next month', '2027-01-21', '2026-12-21', 'Thursday'],
    ['the same date, next year', '2027-12-21', '2026-12-21', 'Tuesday'],
    ['the same date, last year', '2025-12-21', '2026-12-21', 'Sunday'],
  ])('other days: %s (%s, today %s) -> %j', (_case, date, today, label) => {
    expect(relativeDayLabel(date, today)).toBe(label)
  })

  it.each([
    // [case, today, yesterday, tomorrow]
    ['a month start (Dec 1)', '2026-12-01', '2026-11-30', '2026-12-02'],
    ['a month end (Nov 30)', '2026-11-30', '2026-11-29', '2026-12-01'],
    ['a year start (Jan 1, 2027)', '2027-01-01', '2026-12-31', '2027-01-02'],
    ['a year end (Dec 31, 2026)', '2026-12-31', '2026-12-30', '2027-01-01'],
    ['a leap day (Feb 29, 2028)', '2028-02-29', '2028-02-28', '2028-03-01'],
    ['Feb 28 in a non-leap year', '2026-02-28', '2026-02-27', '2026-03-01'],
    ['the US DST start (Mar 8, 2026)', '2026-03-08', '2026-03-07', '2026-03-09'],
    ['the US DST end (Nov 1, 2026)', '2026-11-01', '2026-10-31', '2026-11-02'],
  ])('month and year boundaries: on %s, -1 / 0 / +1 read Yesterday / Today / Tomorrow', (_case, today, yesterday, tomorrow) => {
    expect(relativeDayLabel(yesterday, today)).toBe('Yesterday')
    expect(relativeDayLabel(today, today)).toBe('Today')
    expect(relativeDayLabel(tomorrow, today)).toBe('Tomorrow')
  })

  it('across the year boundary, +/-2 days fall back to the weekday', () => {
    expect(relativeDayLabel('2027-01-02', '2026-12-31')).toBe('Saturday')
    expect(relativeDayLabel('2026-12-30', '2027-01-01')).toBe('Wednesday')
  })
})

describe('today', () => {
  it('toIsoDate formats a local date with zero padding', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(toIsoDate(new Date(2026, 10, 17, 23, 59, 59))).toBe('2026-11-17')
  })

  it('todayIso uses the local calendar date, even just before midnight', () => {
    expect(todayIso(new Date(2026, 11, 2, 0, 0, 0))).toBe('2026-12-02')
    expect(todayIso(new Date(2026, 11, 2, 23, 59, 59))).toBe('2026-12-02')
  })

  it('todayIso defaults to the current time', () => {
    expect(todayIso()).toBe(toIsoDate(new Date()))
  })

  it('Today is highlighted: isToday is true only for the local date of "now"', () => {
    const now = new Date(2026, 11, 2, 18, 45)

    expect(isToday('2026-12-02', now)).toBe(true)
    expect(isToday('2026-12-01', now)).toBe(false)
    expect(isToday('2026-12-03', now)).toBe(false)
  })
})
