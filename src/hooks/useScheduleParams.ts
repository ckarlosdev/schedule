import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { addDays, addWeeks, parseIsoDate, todayIso, weekStartOf, type IsoDate } from '../lib/dates'
import type { SearchFilter } from '../lib/schedule'
import {
  canonicalScheduleSearch,
  hasExplicitWeek,
  parseScheduleParams,
  scheduleParamsKey,
  serializeScheduleParams,
  toSearchString,
  type ScheduleParams,
} from '../lib/scheduleParams'

/**
 * `location.state` of a history entry pushed by a drill-down: the comparison keys
 * (`scheduleParamsKey`) of the in-app entries beneath it, oldest first. Closing a drill-down goes
 * back through history only when the view it returns to is one of them.
 */
interface DrillDownState {
  sqParents: string[]
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function parentsOf(state: unknown): string[] {
  if (typeof state === 'object' && state !== null && 'sqParents' in state && isStringArray(state.sqParents)) {
    return state.sqParents
  }
  return []
}

function isPositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}

export interface ScheduleParamsState extends ScheduleParams {
  /** Push: opens a day; the week becomes that day's week (the entry is kept only in the same week). */
  openDay: (date: IsoDate) => void
  /**
   * Like `openDay`, but when no day is open and the date is in another week, the current entry is
   * first replaced with that week's overview, so Back shows the overview of the day's own week
   * (change phone-start-day-picker, the load-time day picker). With a day open it is `openDay`.
   */
  openDayInItsWeek: (date: IsoDate) => void
  /** Push: opens a schedule entry (`jobSchedulesId`). */
  openEntry: (id: number) => void
  /** Closes the entry: Back when it was opened in this session, otherwise a replace. */
  closeEntry: () => void
  /** Closes the day and any open entry: Back when they were opened in this session, otherwise a replace. */
  closeDay: () => void
  /** Replace: moves by whole weeks, closing the day and entry and keeping the filter. */
  stepWeek: (delta: number) => void
  /** Replace: shows the week that contains today, closing the day and entry and keeping the filter. */
  goToToday: () => void
  /** Replace: moves the open day (across weeks when needed) and closes the entry. */
  stepDay: (delta: number) => void
  /** Push: sets the `job` or `employee` filter (removing the other) and closes the entry. */
  setSearchFilter: (filter: SearchFilter) => void
  /** Replace: removes the `job` and `employee` filter. */
  clearSearchFilter: () => void
}

interface Snapshot {
  params: ScheduleParams
  search: string
  state: unknown
  weekIsExplicit: boolean
}

/**
 * The view state in the URL search parameters (design.md Decision 5). Values are validated and
 * normalized by `parseScheduleParams`, and a non-canonical URL (invalid values, a `week` that is
 * not a Sunday, another parameter order) is rewritten in place with a replace.
 *
 * Drill-down (opening a day, an entry or a filter) pushes a history entry, so Back undoes it;
 * stepping weeks or days replaces the current entry. The actions are stable and always build on
 * the latest URL.
 */
export function useScheduleParams(): ScheduleParamsState {
  const location = useLocation()
  const navigate = useNavigate()
  const today = todayIso()
  const { search } = location

  const searchParams = useMemo(() => new URLSearchParams(search), [search])
  const params = useMemo(() => parseScheduleParams(searchParams, today), [searchParams, today])
  const weekIsExplicit = hasExplicitWeek(searchParams)
  const canonicalSearch = canonicalScheduleSearch(searchParams, today)

  const latest = useRef<Snapshot>({ params, search, state: location.state, weekIsExplicit })
  useLayoutEffect(() => {
    latest.current = { params, search: location.search, state: location.state, weekIsExplicit }
  }, [location, params, weekIsExplicit])

  // Canonical URL: idempotent, so a second run (StrictMode) only repeats the same replace.
  const locationState: unknown = location.state
  useEffect(() => {
    if (search !== canonicalSearch) {
      void navigate({ search: canonicalSearch }, { replace: true, state: locationState })
    }
  }, [search, canonicalSearch, locationState, navigate])

  const go = useCallback(
    (next: ScheduleParams, history: 'push' | 'replace') => {
      const current = latest.current
      const includeWeek = current.weekIsExplicit || next.week !== current.params.week || next.day !== null
      const nextSearch = toSearchString(serializeScheduleParams(next, { includeWeek }))
      if (nextSearch === current.search) {
        return
      }
      const state: unknown =
        history === 'push'
          ? ({
              sqParents: [...parentsOf(current.state), scheduleParamsKey(current.params)],
            } satisfies DrillDownState)
          : current.state
      void navigate({ search: nextSearch }, { replace: history === 'replace', state })
      // Optimistic, so a second action in the same event builds on this one.
      latest.current = { params: next, search: nextSearch, state, weekIsExplicit: includeWeek }
    },
    [navigate],
  )

  const close = useCallback(
    (next: ScheduleParams) => {
      const current = latest.current
      const nextKey = scheduleParamsKey(next)
      if (nextKey === scheduleParamsKey(current.params)) {
        return
      }
      const parents = parentsOf(current.state)
      const index = parents.lastIndexOf(nextKey)
      if (index < 0) {
        // Opened from a shared link (or the view beneath changed): stay in the app.
        go(next, 'replace')
        return
      }
      void navigate(index - parents.length)
      // Optimistic, so a repeated close cannot walk past the app's first entry.
      latest.current = {
        params: next,
        search: toSearchString(serializeScheduleParams(next)),
        state: index > 0 ? ({ sqParents: parents.slice(0, index) } satisfies DrillDownState) : null,
        weekIsExplicit: true,
      }
    },
    [go, navigate],
  )

  const openDay = useCallback(
    (date: IsoDate) => {
      const day = parseIsoDate(date)
      if (!day) {
        return
      }
      const current = latest.current.params
      const week = weekStartOf(day)
      go({ ...current, week, day, entry: week === current.week ? current.entry : null }, 'push')
    },
    [go],
  )

  const openDayInItsWeek = useCallback(
    (date: IsoDate) => {
      const day = parseIsoDate(date)
      if (!day) {
        return
      }
      const current = latest.current.params
      const week = weekStartOf(day)
      if (current.day === null && week !== current.week) {
        // Two navigations in a row: the replace updates `latest` optimistically, so the push
        // below records that week's overview as its parent and Back returns to it.
        go({ ...current, week, day: null, entry: null }, 'replace')
      }
      openDay(day)
    },
    [go, openDay],
  )

  const openEntry = useCallback(
    (id: number) => {
      if (isPositiveInteger(id)) {
        go({ ...latest.current.params, entry: id }, 'push')
      }
    },
    [go],
  )

  const closeEntry = useCallback(() => {
    const current = latest.current.params
    if (current.entry !== null) {
      close({ ...current, entry: null })
    }
  }, [close])

  const closeDay = useCallback(() => {
    const current = latest.current.params
    if (current.day !== null) {
      close({ ...current, day: null, entry: null })
    }
  }, [close])

  const stepWeek = useCallback(
    (delta: number) => {
      const current = latest.current.params
      go({ ...current, week: addWeeks(current.week, delta), day: null, entry: null }, 'replace')
    },
    [go],
  )

  const goToToday = useCallback(() => {
    go({ ...latest.current.params, week: weekStartOf(todayIso()), day: null, entry: null }, 'replace')
  }, [go])

  const stepDay = useCallback(
    (delta: number) => {
      const current = latest.current.params
      if (current.day === null) {
        return
      }
      const day = addDays(current.day, delta)
      go({ ...current, week: weekStartOf(day), day, entry: null }, 'replace')
    },
    [go],
  )

  const setSearchFilter = useCallback(
    (filter: SearchFilter) => {
      if (isPositiveInteger(filter.id)) {
        go({ ...latest.current.params, searchFilter: { type: filter.type, id: filter.id }, entry: null }, 'push')
      }
    },
    [go],
  )

  const clearSearchFilter = useCallback(() => {
    const current = latest.current.params
    if (current.searchFilter !== null) {
      go({ ...current, searchFilter: null }, 'replace')
    }
  }, [go])

  return useMemo(
    () => ({
      ...params,
      openDay,
      openDayInItsWeek,
      openEntry,
      closeEntry,
      closeDay,
      stepWeek,
      goToToday,
      stepDay,
      setSearchFilter,
      clearSearchFilter,
    }),
    [
      params,
      openDay,
      openDayInItsWeek,
      openEntry,
      closeEntry,
      closeDay,
      stepWeek,
      goToToday,
      stepDay,
      setSearchFilter,
      clearSearchFilter,
    ],
  )
}
