import { describe, expect, it } from 'vitest'
import {
  canonicalScheduleSearch,
  hasExplicitWeek,
  parsePositiveInteger,
  parseScheduleParams,
  scheduleParamsKey,
  serializeScheduleParams,
  toSearchString,
  type ScheduleParams,
} from './scheduleParams'

/**
 * Pure view-state parsing and serialization (design.md Decision 5; schedule-browsing spec
 * "Sunday-to-Saturday week" and "View state in the URL"). Every case pins `today` explicitly.
 * TODAY is Wednesday, Dec 2, 2026, whose week is Sun Nov 29 - Sat Dec 5, 2026.
 */

const TODAY = '2026-12-02'
const CURRENT_WEEK = '2026-11-29'

function parse(search: string, today: string = TODAY): ScheduleParams {
  return parseScheduleParams(new URLSearchParams(search), today)
}

function canonical(search: string, today: string = TODAY): string {
  return canonicalScheduleSearch(new URLSearchParams(search), today)
}

describe('parseScheduleParams', () => {
  describe('Sunday-to-Saturday week', () => {
    it('Opening the app on a Wednesday: Wed Dec 2, 2026 with no week in the URL shows the week of Nov 29 - Dec 5, 2026', () => {
      expect(parse('')).toEqual({ week: '2026-11-29', day: null, entry: null, searchFilter: null })
    })

    it.each([
      ['a Sunday (itself)', '2026-11-29', '2026-11-29'],
      ['a Wednesday', '2026-12-02', '2026-11-29'],
      ['a Saturday', '2026-12-05', '2026-11-29'],
      ['the next Sunday', '2026-12-06', '2026-12-06'],
      ['a Friday across the year boundary', '2027-01-01', '2026-12-27'],
      ['a leap day', '2028-02-29', '2028-02-27'],
    ])('normalizes week=%s (%s) to its Sunday %s', (_label, week, sunday) => {
      expect(parse(`week=${week}`).week).toBe(sunday)
    })

    it.each([
      ['Sunday', '2026-11-29'],
      ['Saturday', '2026-12-05'],
      ['the next Sunday', '2026-12-06'],
    ])('with no week in the URL, today on a %s (%s) opens the week that contains it', (_label, today) => {
      expect(parse('', today).week).toBe(parse(`week=${today}`).week)
    })
  })

  describe('Invalid URL parameters', () => {
    it.each([
      ['a word', 'garbage'],
      ['an impossible day', '2026-02-30'],
      ['an impossible month', '2026-13-01'],
      ['an unpadded date', '2026-1-5'],
      ['an empty value', ''],
    ])('a malformed week (%s: %j) falls back to the current week', (_label, week) => {
      expect(parse(`week=${encodeURIComponent(week)}`)).toEqual({
        week: CURRENT_WEEK,
        day: null,
        entry: null,
        searchFilter: null,
      })
    })

    it('a valid requested week is shown even when other parameters are malformed', () => {
      expect(parse('week=2027-01-05&day=nope&entry=abc&job=x&employee=-3')).toEqual({
        week: '2027-01-03',
        day: null,
        entry: null,
        searchFilter: null,
      })
    })

    it.each(['garbage', '2026-02-30', '2026-13-01', '2026-1-5'])('a malformed day (%j) is dropped', (day) => {
      expect(parse(`week=2026-11-29&day=${day}`).day).toBeNull()
    })

    it.each([
      ['letters', 'abc'],
      ['zero', '0'],
      ['a negative number', '-1'],
      ['a decimal', '1.5'],
      ['an exponent', '1e3'],
      ['a leading zero', '01'],
      ['a plus sign', '+1'],
      ['an empty value', ''],
      ['beyond the safe integer range', '9007199254740993'],
    ])('a malformed entry (%s: %j) is dropped', (_label, entry) => {
      expect(parse(`week=2026-11-29&entry=${encodeURIComponent(entry)}`).entry).toBeNull()
    })

    it.each(['abc', '0', '-1', '1.5'])('a malformed job (%j) or employee filter is dropped', (id) => {
      expect(parse(`job=${id}`).searchFilter).toBeNull()
      expect(parse(`employee=${id}`).searchFilter).toBeNull()
    })
  })

  describe('day and week', () => {
    it('a valid day inside the week is kept', () => {
      expect(parse('week=2026-11-29&day=2026-11-30')).toMatchObject({ week: '2026-11-29', day: '2026-11-30' })
    })

    it('the week from a mid-week value still keeps a day of that week', () => {
      expect(parse('week=2026-12-02&day=2026-12-05')).toMatchObject({ week: '2026-11-29', day: '2026-12-05' })
    })

    it('a valid day with no week gives the week from the day', () => {
      expect(parse('day=2026-12-09')).toMatchObject({ week: '2026-12-06', day: '2026-12-09' })
    })

    it.each(['garbage', '2026-02-30', '2026-13-01', '2026-1-5'])(
      'a valid day with an invalid week (%j) gives the week from the day',
      (week) => {
        expect(parse(`week=${week}&day=2026-12-09`)).toMatchObject({ week: '2026-12-06', day: '2026-12-09' })
      },
    )

    it('a valid day outside a valid week is dropped and the week is kept', () => {
      expect(parse('week=2026-11-29&day=2026-12-09')).toMatchObject({ week: '2026-11-29', day: null })
      expect(parse('week=2026-12-06&day=2026-12-05')).toMatchObject({ week: '2026-12-06', day: null })
    })
  })

  describe('View state in the URL', () => {
    it('Sharing a job link: week, day and entry of job 2402 on Mon Nov 30, 2026 are restored', () => {
      expect(parse('week=2026-11-29&day=2026-11-30&entry=1')).toEqual({
        week: '2026-11-29',
        day: '2026-11-30',
        entry: 1,
        searchFilter: null,
      })
    })

    it('an entry is kept as a positive integer without a day (desktop detail)', () => {
      expect(parse('week=2026-11-29&entry=157')).toMatchObject({ day: null, entry: 157 })
    })
  })

  describe('Filter restored from URL', () => {
    it('job=157 restores the job filter', () => {
      expect(parse('job=157').searchFilter).toEqual({ type: 'job', id: 157 })
    })

    it('employee=33 restores the employee filter', () => {
      expect(parse('employee=33').searchFilter).toEqual({ type: 'employee', id: 33 })
    })

    it('when both job and employee are valid, job wins and employee is dropped', () => {
      expect(parse('employee=3&job=7').searchFilter).toEqual({ type: 'job', id: 7 })
    })

    it('when job is invalid, a valid employee is kept', () => {
      expect(parse('job=abc&employee=33').searchFilter).toEqual({ type: 'employee', id: 33 })
    })
  })
})

describe('parsePositiveInteger', () => {
  it.each([
    ['1', 1],
    ['157', 157],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
  ])('%j -> %i', (value, expected) => {
    expect(parsePositiveInteger(value)).toBe(expected)
  })

  it.each(['abc', '0', '-1', '1.5', '01', '+1', '1e3', ' 1', '1 ', '0x10', '', '9007199254740993'])(
    '%j -> null',
    (value) => {
      expect(parsePositiveInteger(value)).toBeNull()
    },
  )

  it('null and undefined -> null', () => {
    expect(parsePositiveInteger(null)).toBeNull()
    expect(parsePositiveInteger(undefined)).toBeNull()
  })
})

describe('hasExplicitWeek', () => {
  it.each([
    ['', false],
    ['week=garbage', false],
    ['day=garbage', false],
    ['entry=1&job=157', false],
    ['week=2026-12-02', true],
    ['day=2026-12-02', true],
    ['week=garbage&day=2026-12-02', true],
  ])('%j -> %s', (search, expected) => {
    expect(hasExplicitWeek(new URLSearchParams(search))).toBe(expected)
  })
})

describe('serializeScheduleParams', () => {
  const full: ScheduleParams = {
    week: '2026-11-29',
    day: '2026-11-30',
    entry: 1,
    searchFilter: { type: 'employee', id: 33 },
  }

  it('writes the parameters in a stable order: week, day, entry, then job or employee', () => {
    expect(serializeScheduleParams(full).toString()).toBe('week=2026-11-29&day=2026-11-30&entry=1&employee=33')
    expect(serializeScheduleParams({ ...full, searchFilter: { type: 'job', id: 157 } }).toString()).toBe(
      'week=2026-11-29&day=2026-11-30&entry=1&job=157',
    )
  })

  it('leaves out null values', () => {
    expect(serializeScheduleParams({ week: '2026-11-29', day: null, entry: null, searchFilter: null }).toString()).toBe(
      'week=2026-11-29',
    )
  })

  it('leaves out week when includeWeek is false', () => {
    expect(serializeScheduleParams({ ...full, day: null, entry: null }, { includeWeek: false }).toString()).toBe(
      'employee=33',
    )
  })

  it('round-trips through parseScheduleParams', () => {
    expect(parseScheduleParams(serializeScheduleParams(full), TODAY)).toEqual(full)
  })
})

describe('toSearchString', () => {
  it('is empty with no parameters and starts with "?" otherwise', () => {
    expect(toSearchString(new URLSearchParams())).toBe('')
    expect(toSearchString(new URLSearchParams('week=2026-11-29'))).toBe('?week=2026-11-29')
  })
})

describe('scheduleParamsKey', () => {
  it('always includes the week, so "current week" and its explicit form compare equal', () => {
    expect(scheduleParamsKey(parse(''))).toBe(scheduleParamsKey(parse(`week=${CURRENT_WEEK}`)))
    expect(scheduleParamsKey(parse(''))).toContain(`week=${CURRENT_WEEK}`)
  })

  it('differs when any part of the view differs', () => {
    const base = scheduleParamsKey(parse('week=2026-11-29&day=2026-11-30'))
    expect(scheduleParamsKey(parse('week=2026-11-29'))).not.toBe(base)
    expect(scheduleParamsKey(parse('week=2026-11-29&day=2026-11-30&entry=1'))).not.toBe(base)
    expect(scheduleParamsKey(parse('week=2026-11-29&day=2026-11-30&job=157'))).not.toBe(base)
  })
})

describe('canonicalScheduleSearch (Invalid URL parameters are dropped silently)', () => {
  it.each([
    ['a bare URL keeps week absent', '', ''],
    ['a mid-week week is normalized and a malformed entry dropped', '?week=2026-12-02&entry=abc', '?week=2026-11-29'],
    ['a malformed week means the current week', '?week=garbage', ''],
    ['a day with no week gets its week', '?day=2026-12-02', '?week=2026-11-29&day=2026-12-02'],
    [
      'job wins over employee and the week comes from the day',
      '?employee=3&job=7&day=2026-12-09',
      '?week=2026-12-06&day=2026-12-09&job=7',
    ],
    ['unknown parameters are dropped', '?foo=1&week=2026-11-29&utm_source=x', '?week=2026-11-29'],
    ['the parameter order is stable', '?job=157&entry=1&day=2026-11-30&week=2026-11-29', '?week=2026-11-29&day=2026-11-30&entry=1&job=157'],
    ['a day outside the week is dropped', '?week=2026-11-29&day=2026-12-09', '?week=2026-11-29'],
    ['a filter alone keeps week absent', '?employee=33', '?employee=33'],
    ['a malformed week with a filter keeps the filter', '?week=garbage&job=157', '?job=157'],
  ])('%s: %j -> %j', (_label, search, expected) => {
    expect(canonical(search)).toBe(expected)
  })

  it.each([
    '',
    '?week=2026-11-29',
    '?week=2026-11-29&day=2026-11-30&entry=1&job=157',
    '?week=2026-12-06&employee=33',
    '?entry=4',
  ])('is idempotent: canonicalizing %j again returns it unchanged', (search) => {
    const once = canonical(search)
    expect(once).toBe(search)
    expect(canonical(once)).toBe(once)
  })
})
