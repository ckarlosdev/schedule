import { act, renderHook } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { UNSAFE_createMemoryHistory, unstable_HistoryRouter as HistoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseScheduleParams, scheduleParamsKey } from '../lib/scheduleParams'
import { useScheduleParams } from './useScheduleParams'

/**
 * `useScheduleParams` (design.md Decision 5; schedule-browsing spec "Sunday-to-Saturday week",
 * "Week navigation", "Moving between days", "View state in the URL"; schedule-search spec
 * "Filter restored from URL").
 *
 * The hook runs inside a declarative router (like `BrowserRouter` in App.tsx) over a memory
 * history whose `push` / `replace` / `go` calls are recorded, so each test can tell a push from a
 * replace and follow the history index. `length` mirrors the number of entries a browser would
 * keep (a push drops the forward entries).
 *
 * Today is pinned to Wednesday, Dec 2, 2026 (week of Sun Nov 29 - Sat Dec 5, 2026); only `Date`
 * is faked, so React's scheduler keeps its real timers.
 */

const TODAY = new Date(2026, 11, 2, 9, 30)

type MemoryHistory = ReturnType<typeof UNSAFE_createMemoryHistory>
type InitialEntry = string | { pathname: string; search: string; state: unknown }

interface TrackedHistory {
  history: MemoryHistory
  /** Every history call, in order: "push", "replace" or "go <delta>". */
  ops: string[]
  /** Entries a browser would hold: grows on push (after dropping forward entries), never on replace/go. */
  length: () => number
}

function trackHistory(initialEntries: InitialEntry[], initialIndex?: number): TrackedHistory {
  const history = UNSAFE_createMemoryHistory({ initialEntries, initialIndex, v5Compat: true })
  const ops: string[] = []
  let length = initialEntries.length
  const { push, replace, go } = history
  history.push = (...args: Parameters<MemoryHistory['push']>) => {
    ops.push('push')
    push(...args)
    length = history.index + 1
  }
  history.replace = (...args: Parameters<MemoryHistory['replace']>) => {
    ops.push('replace')
    replace(...args)
  }
  history.go = (delta: number) => {
    ops.push(`go ${delta}`)
    go(delta)
  }
  return { history, ops, length: () => length }
}

function renderScheduleParams(
  initial: InitialEntry | InitialEntry[],
  { initialIndex, strict = false }: { initialIndex?: number; strict?: boolean } = {},
) {
  const tracked = trackHistory(Array.isArray(initial) ? initial : [initial], initialIndex)
  const wrapper = ({ children }: { children: ReactNode }) => {
    const router = <HistoryRouter history={tracked.history}>{children}</HistoryRouter>
    return strict ? <StrictMode>{router}</StrictMode> : router
  }
  const view = renderHook(() => useScheduleParams(), { wrapper })
  const { history } = tracked
  return {
    ...view,
    ...tracked,
    search: () => history.location.search,
    state: (): unknown => history.location.state,
    /** Runs `action` in `act` and returns the history calls it made. */
    run: (action: () => void): string[] => {
      const before = tracked.ops.length
      act(action)
      return tracked.ops.slice(before)
    },
  }
}

/** The comparison key the hook stores in `sqParents` for a URL search. */
function keyOf(search: string): string {
  return scheduleParamsKey(parseScheduleParams(new URLSearchParams(search), '2026-12-02'))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useScheduleParams', () => {
  describe('Sunday-to-Saturday week', () => {
    it('Opening the app on a Wednesday: Dec 2, 2026 with no week in the URL shows the week of Nov 29 - Dec 5, 2026', () => {
      const view = renderScheduleParams('/')

      expect(view.result.current).toMatchObject({ week: '2026-11-29', day: null, entry: null, searchFilter: null })
      // A bare URL keeps `week` absent ("the current week") and is not rewritten.
      expect(view.search()).toBe('')
      expect(view.ops).toEqual([])
    })

    it('normalizes a mid-week `week` to its Sunday', () => {
      const view = renderScheduleParams('/?week=2026-12-09')

      expect(view.result.current.week).toBe('2026-12-06')
    })
  })

  describe('Invalid URL parameters: the URL is rewritten to its canonical form with a replace', () => {
    it.each([
      ['a mid-week week and a malformed entry', '?week=2026-12-02&entry=abc', '?week=2026-11-29'],
      ['a malformed week', '?week=garbage', ''],
      ['an impossible date', '?week=2026-02-30', ''],
      ['an impossible month', '?week=2026-13-01', ''],
      ['an unpadded date', '?week=2026-1-5', ''],
      ['a day with no week', '?day=2026-12-02', '?week=2026-11-29&day=2026-12-02'],
      ['both filters, and a day with no week', '?employee=3&job=7&day=2026-12-09', '?week=2026-12-06&day=2026-12-09&job=7'],
      ['unknown parameters', '?foo=1&week=2026-11-29&bar=2', '?week=2026-11-29'],
      ['another parameter order', '?entry=1&week=2026-11-29', '?week=2026-11-29&entry=1'],
      ['a day outside the week', '?week=2026-11-29&day=2026-12-09', '?week=2026-11-29'],
    ])('%s: %j -> %j, without adding a history entry', (_label, search, expected) => {
      const view = renderScheduleParams(`/${search}`)

      expect(view.search()).toBe(expected)
      expect(view.ops.length).toBeGreaterThan(0)
      expect(view.ops.every((op) => op === 'replace')).toBe(true)
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)
    })

    it('the requested week is shown when its date is valid, and the current week otherwise, without an error', () => {
      expect(renderScheduleParams('/?week=2027-01-05&entry=abc').result.current).toMatchObject({
        week: '2027-01-03',
        entry: null,
      })
      expect(renderScheduleParams('/?week=garbage').result.current).toMatchObject({ week: '2026-11-29', day: null })
    })

    it('rewrites in place in the middle of the history: Back still returns to the previous page', () => {
      const view = renderScheduleParams(['/previous', '/?week=2026-12-02&day=nope'])

      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.history.index).toBe(1)
      expect(view.length()).toBe(2)

      act(() => view.history.go(-1))
      expect(view.history.location.pathname).toBe('/previous')
    })

    it('keeps the history entry state when rewriting', () => {
      const state = { sqParents: [keyOf('?week=2026-11-29')] }
      const view = renderScheduleParams({ pathname: '/', search: '?week=2026-12-02&day=2026-11-30&foo=1', state })

      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.state()).toEqual(state)
    })

    it.each(['', '?week=2026-11-29', '?week=2026-11-29&day=2026-11-30&entry=1&job=157', '?employee=33'])(
      'leaves a canonical URL (%j) untouched',
      (search) => {
        const view = renderScheduleParams(`/${search}`)

        expect(view.search()).toBe(search)
        expect(view.ops).toEqual([])
      },
    )

    it('under StrictMode, the rewrite still leaves a single history entry', () => {
      const view = renderScheduleParams('/?week=2026-12-02&entry=abc', { strict: true })

      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.ops).not.toContain('push')
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)
    })
  })

  describe('View state in the URL', () => {
    it('Sharing a job link: opening the URL of job entry 1 on Mon Nov 30, 2026 restores the week, the day and the open detail', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1')

      expect(view.result.current).toMatchObject({ week: '2026-11-29', day: '2026-11-30', entry: 1, searchFilter: null })
      expect(view.ops).toEqual([])
    })

    it('Filter restored from URL: job=157 restores the job filter', () => {
      const view = renderScheduleParams('/?job=157')

      expect(view.result.current).toMatchObject({ week: '2026-11-29', searchFilter: { type: 'job', id: 157 } })
      expect(view.search()).toBe('?job=157')
    })

    it('Filter restored from URL: employee=33 restores the employee filter', () => {
      const view = renderScheduleParams('/?week=2026-12-06&employee=33')

      expect(view.result.current).toMatchObject({ week: '2026-12-06', searchFilter: { type: 'employee', id: 33 } })
    })
  })

  describe('drill-down pushes a history entry', () => {
    it('Opening a day: openDay pushes the day and records the view beneath it', () => {
      const view = renderScheduleParams('/')

      expect(view.run(() => view.result.current.openDay('2026-11-30'))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.result.current).toMatchObject({ week: '2026-11-29', day: '2026-11-30', entry: null })
      expect(view.history.index).toBe(1)
      expect(view.length()).toBe(2)
      expect(view.state()).toEqual({ sqParents: [keyOf('')] })
    })

    it('openDay in another week moves the week to that day, drops the entry and keeps the filter', () => {
      const view = renderScheduleParams('/?week=2026-11-29&entry=1&job=157')

      expect(view.run(() => view.result.current.openDay('2026-12-09'))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-12-06&day=2026-12-09&job=157')
      expect(view.result.current).toMatchObject({ week: '2026-12-06', day: '2026-12-09', entry: null })
    })

    it('openDay in the same week keeps the open entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29&entry=1')

      expect(view.run(() => view.result.current.openDay('2026-11-30'))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&entry=1')
    })

    it('openEntry pushes the entry on top of the day view', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30')

      expect(view.run(() => view.result.current.openEntry(2))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&entry=2')
      expect(view.result.current.entry).toBe(2)
      expect(view.state()).toEqual({ sqParents: [keyOf('?week=2026-11-29&day=2026-11-30')] })
    })

    it('openEntry works without a day (desktop grid)', () => {
      const view = renderScheduleParams('/?week=2026-11-29')

      expect(view.run(() => view.result.current.openEntry(4))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&entry=4')
    })

    it('week -> day -> entry: each step pushes and the parents stack up, oldest first', () => {
      const view = renderScheduleParams('/')

      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(1))

      expect(view.ops).toEqual(['push', 'push'])
      expect(view.history.index).toBe(2)
      expect(view.length()).toBe(3)
      expect(view.state()).toEqual({ sqParents: [keyOf(''), keyOf('?week=2026-11-29&day=2026-11-30')] })
    })

    it('two actions in the same event build on each other', () => {
      const view = renderScheduleParams('/?week=2026-11-29')

      const ops = view.run(() => {
        view.result.current.openDay('2026-11-30')
        view.result.current.openEntry(1)
      })

      expect(ops).toEqual(['push', 'push'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&entry=1')
      expect(view.state()).toEqual({
        sqParents: [keyOf('?week=2026-11-29'), keyOf('?week=2026-11-29&day=2026-11-30')],
      })
    })

    it('Job filter applied: setSearchFilter pushes the job filter, removing the employee filter and the entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1&employee=33')

      expect(view.run(() => view.result.current.setSearchFilter({ type: 'job', id: 157 }))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&job=157')
      expect(view.result.current).toMatchObject({ entry: null, searchFilter: { type: 'job', id: 157 } })
    })

    it('Employee filter applied: setSearchFilter pushes the employee filter, removing the job filter', () => {
      const view = renderScheduleParams('/?week=2026-11-29&job=157')

      expect(view.run(() => view.result.current.setSearchFilter({ type: 'employee', id: 33 }))).toEqual(['push'])
      expect(view.search()).toBe('?week=2026-11-29&employee=33')
    })

    it('setSearchFilter on the current week keeps the week implicit', () => {
      const view = renderScheduleParams('/')

      expect(view.run(() => view.result.current.setSearchFilter({ type: 'job', id: 157 }))).toEqual(['push'])
      expect(view.search()).toBe('?job=157')
      expect(view.result.current.week).toBe('2026-11-29')
    })
  })

  describe('stepping replaces the current entry', () => {
    it('Next week: from Nov 29 - Dec 5, 2026, stepWeek(1) shows Dec 6 - Dec 12, 2026 with a replace', () => {
      const view = renderScheduleParams('/?week=2026-11-29')

      expect(view.run(() => view.result.current.stepWeek(1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-12-06')
      expect(view.result.current.week).toBe('2026-12-06')
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)
    })

    it('stepWeek(-1) shows the previous week', () => {
      const view = renderScheduleParams('/?week=2026-11-29')

      expect(view.run(() => view.result.current.stepWeek(-1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-22')
    })

    it('stepWeek from the implicit current week writes the new week', () => {
      const view = renderScheduleParams('/')

      expect(view.run(() => view.result.current.stepWeek(1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-12-06')
    })

    it('stepWeek closes the day and the entry and keeps the search filter', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1&job=157')

      expect(view.run(() => view.result.current.stepWeek(1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-12-06&job=157')
      expect(view.result.current).toMatchObject({ day: null, entry: null, searchFilter: { type: 'job', id: 157 } })
    })

    it('Job filter across weeks: the filter persists while stepping several weeks, and Back does not walk through them', () => {
      const view = renderScheduleParams(['/previous', '/?week=2026-11-29&job=157'])

      view.run(() => view.result.current.stepWeek(1))
      view.run(() => view.result.current.stepWeek(1))
      view.run(() => view.result.current.stepWeek(-3))

      expect(view.ops).toEqual(['replace', 'replace', 'replace'])
      expect(view.search()).toBe('?week=2026-11-22&job=157')
      expect(view.result.current.searchFilter).toEqual({ type: 'job', id: 157 })
      expect(view.history.index).toBe(1)
      expect(view.length()).toBe(2)

      act(() => view.history.go(-1))
      expect(view.history.location.pathname).toBe('/previous')
    })

    it('Back to today: from a week that does not contain today, goToToday shows the current week with a replace', () => {
      const view = renderScheduleParams('/?week=2027-01-03&day=2027-01-05&entry=6&employee=33')

      expect(view.run(() => view.result.current.goToToday())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&employee=33')
      expect(view.result.current).toMatchObject({
        week: '2026-11-29',
        day: null,
        entry: null,
        searchFilter: { type: 'employee', id: 33 },
      })
      expect(view.history.index).toBe(0)
    })

    it('goToToday from a day of the current week closes the day', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1')

      expect(view.run(() => view.result.current.goToToday())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29')
    })

    it('Moving between days: from Saturday Dec 5, 2026 the next day is Sunday Dec 6 and the week advances', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-12-05&entry=4')

      expect(view.run(() => view.result.current.stepDay(1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-12-06&day=2026-12-06')
      expect(view.result.current).toMatchObject({ week: '2026-12-06', day: '2026-12-06', entry: null })
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)
    })

    it('Moving between days: from Sunday Dec 6, 2026 the previous day is Saturday Dec 5 and the week goes back', () => {
      const view = renderScheduleParams('/?week=2026-12-06&day=2026-12-06')

      expect(view.run(() => view.result.current.stepDay(-1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-12-05')
      expect(view.result.current).toMatchObject({ week: '2026-11-29', day: '2026-12-05' })
    })

    it('stepDay inside the week keeps the week and the filter and closes the entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1&job=157')

      expect(view.run(() => view.result.current.stepDay(1))).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-12-01&job=157')
    })

    it('Clearing the filter: clearSearchFilter removes the filter with a replace and keeps the view', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&job=157')

      expect(view.run(() => view.result.current.clearSearchFilter())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.result.current.searchFilter).toBeNull()
      expect(view.history.index).toBe(0)
    })
  })

  describe('closing a drill-down', () => {
    it('Back button closes the detail: with a job open on the day view, Back closes it and the day view remains', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(2))

      act(() => view.history.go(-1))

      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.result.current).toMatchObject({ week: '2026-11-29', day: '2026-11-30', entry: null })
      expect(view.history.index).toBe(1)
    })

    it('closeEntry after openEntry goes back one entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(2))

      expect(view.run(() => view.result.current.closeEntry())).toEqual(['go -1'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.result.current.entry).toBeNull()
      expect(view.history.index).toBe(1)
    })

    it('closeDay with an entry open goes back two entries, to the week', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(2))

      expect(view.run(() => view.result.current.closeDay())).toEqual(['go -2'])
      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.result.current).toMatchObject({ day: null, entry: null })
      expect(view.history.index).toBe(0)
    })

    it('closeDay goes back to the implicit current week it was opened from', () => {
      const view = renderScheduleParams('/')
      view.run(() => view.result.current.openDay('2026-12-02'))

      expect(view.run(() => view.result.current.closeDay())).toEqual(['go -1'])
      expect(view.search()).toBe('')
      expect(view.history.index).toBe(0)
    })

    it('closeEntry on the desktop grid goes back to the week', () => {
      const view = renderScheduleParams('/?week=2026-11-29&job=157')
      view.run(() => view.result.current.openEntry(1))

      expect(view.run(() => view.result.current.closeEntry())).toEqual(['go -1'])
      expect(view.search()).toBe('?week=2026-11-29&job=157')
    })

    it('after moving between days inside the week, closeDay still goes back to the week', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.stepDay(1))

      expect(view.run(() => view.result.current.closeDay())).toEqual(['go -1'])
      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.history.index).toBe(0)
    })

    it('after moving into another week, closeDay replaces the URL with that week (no matching parent)', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-12-05'))
      view.run(() => view.result.current.stepDay(1))

      expect(view.run(() => view.result.current.closeDay())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-12-06')
      expect(view.result.current).toMatchObject({ week: '2026-12-06', day: null })
      expect(view.history.index).toBe(1)
    })

    it('Sharing a job link: closing a detail opened directly from the link replaces the URL and stays in the app', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1')

      expect(view.run(() => view.result.current.closeEntry())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)

      expect(view.run(() => view.result.current.closeDay())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.history.index).toBe(0)
      expect(view.length()).toBe(1)
    })

    it('closeDay on a shared link with an entry open replaces once, to the week', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1')

      expect(view.run(() => view.result.current.closeDay())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.length()).toBe(1)
    })

    it('a shared day link: an entry opened in the app closes with Back, then the day closes with a replace', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30')
      view.run(() => view.result.current.openEntry(1))

      expect(view.run(() => view.result.current.closeEntry())).toEqual(['go -1'])
      expect(view.history.index).toBe(0)
      expect(view.run(() => view.result.current.closeDay())).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29')
      expect(view.history.index).toBe(0)
    })

    it('a repeated close in the same event goes back only once', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(2))

      const ops = view.run(() => {
        view.result.current.closeEntry()
        view.result.current.closeEntry()
      })

      expect(ops).toEqual(['go -1'])
      expect(view.history.index).toBe(1)
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
    })

    it('closing the entry and then the day in the same event goes back to the week', () => {
      const view = renderScheduleParams('/?week=2026-11-29')
      view.run(() => view.result.current.openDay('2026-11-30'))
      view.run(() => view.result.current.openEntry(2))

      const ops = view.run(() => {
        view.result.current.closeEntry()
        view.result.current.closeDay()
      })

      expect(ops).toEqual(['go -1', 'go -1'])
      expect(view.history.index).toBe(0)
      expect(view.search()).toBe('?week=2026-11-29')
    })

    it('a repeated close of a shared link in the same event replaces only once', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1')

      const ops = view.run(() => {
        view.result.current.closeEntry()
        view.result.current.closeEntry()
      })

      expect(ops).toEqual(['replace'])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
    })
  })

  describe('no-ops', () => {
    it.each(['garbage', '2026-02-30', '2026-13-01', '2026-1-5', ''])('openDay(%j) with an invalid date is ignored', (date) => {
      const view = renderScheduleParams('/?week=2026-11-29')

      expect(view.run(() => view.result.current.openDay(date))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29')
    })

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('openEntry(%s) with a non-positive or non-integer id is ignored', (id) => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30')

      expect(view.run(() => view.result.current.openEntry(id))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30')
    })

    it.each([0, -1, 1.5, Number.NaN])('setSearchFilter with id %s is ignored', (id) => {
      const view = renderScheduleParams('/?week=2026-11-29&entry=1')

      expect(view.run(() => view.result.current.setSearchFilter({ type: 'job', id }))).toEqual([])
      expect(view.run(() => view.result.current.setSearchFilter({ type: 'employee', id }))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&entry=1')
    })

    it('stepDay with no day open does nothing', () => {
      const view = renderScheduleParams('/?week=2026-11-29&entry=1')

      expect(view.run(() => view.result.current.stepDay(1))).toEqual([])
      expect(view.run(() => view.result.current.stepDay(-1))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&entry=1')
    })

    it('closing something that is not open does nothing', () => {
      const view = renderScheduleParams('/?week=2026-11-29&job=157')

      expect(view.run(() => view.result.current.closeEntry())).toEqual([])
      expect(view.run(() => view.result.current.closeDay())).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&job=157')
    })

    it('clearSearchFilter with no filter does nothing', () => {
      const view = renderScheduleParams('/?week=2026-11-29')

      expect(view.run(() => view.result.current.clearSearchFilter())).toEqual([])
    })

    it('actions that yield the same URL add no history entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&entry=1&job=157')

      expect(view.run(() => view.result.current.openDay('2026-11-30'))).toEqual([])
      expect(view.run(() => view.result.current.openEntry(1))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&entry=1&job=157')
      expect(view.history.index).toBe(0)
    })

    it('setSearchFilter with the active filter and stepDay(0) (no entry open) add no history entry', () => {
      const view = renderScheduleParams('/?week=2026-11-29&day=2026-11-30&job=157')

      expect(view.run(() => view.result.current.setSearchFilter({ type: 'job', id: 157 }))).toEqual([])
      expect(view.run(() => view.result.current.stepDay(0))).toEqual([])
      expect(view.search()).toBe('?week=2026-11-29&day=2026-11-30&job=157')
      expect(view.history.index).toBe(0)
    })

    it.each(['', '?week=2026-11-29'])('goToToday on the current week (%j) and stepWeek(0) add no history entry', (search) => {
      const view = renderScheduleParams(`/${search}`)

      expect(view.run(() => view.result.current.goToToday())).toEqual([])
      expect(view.run(() => view.result.current.stepWeek(0))).toEqual([])
      expect(view.search()).toBe(search)
    })
  })

  it('the actions are stable across navigations', () => {
    const view = renderScheduleParams('/?week=2026-11-29')
    const before = view.result.current

    view.run(() => view.result.current.stepWeek(1))
    const after = view.result.current

    expect(after.week).toBe('2026-12-06')
    expect(after.openDay).toBe(before.openDay)
    expect(after.openEntry).toBe(before.openEntry)
    expect(after.closeEntry).toBe(before.closeEntry)
    expect(after.closeDay).toBe(before.closeDay)
    expect(after.stepWeek).toBe(before.stepWeek)
    expect(after.goToToday).toBe(before.goToToday)
    expect(after.stepDay).toBe(before.stepDay)
    expect(after.setSearchFilter).toBe(before.setSearchFilter)
    expect(after.clearSearchFilter).toBe(before.clearSearchFilter)
  })
})
