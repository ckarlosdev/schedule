import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CREW_VIEW_STORAGE_KEY, crewViewStore, identityStore, modeStore } from './preferences'
import { useCrewView } from './useCrewView'

/**
 * `crewViewStore` and `useCrewView` over `localStorage` key `sq.crewView` (change
 * day-view-all-names-and-comments, task 3.4; design.md Decision 5; schedule-browsing "Crew view on
 * the phone day view": "Default view", "Summary view", "View remembered"). Only the plain strings
 * `all` and `summary` are accepted; anything else reads as unset, and unset is "All names" (`all`).
 * The crew view is independent of the identity and the mode.
 */

const CREW_VIEW_KEY = 'sq.crewView'

const INVALID_VALUES: Array<[label: string, raw: string]> = [
  ['a capitalized value', 'ALL'],
  ['a capitalized value', 'Summary'],
  ['a JSON string', '"all"'],
  ['a JSON string', '"summary"'],
  ['an unknown value', 'mine'],
  ['an unknown value', 'compact'],
  ['a value with spaces', ' summary '],
  ['an empty string', ''],
]

function blockStorage(...methods: Array<'getItem' | 'setItem' | 'removeItem'>) {
  const blocked = () => {
    throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
  }
  return methods.map((method) => vi.spyOn(Storage.prototype, method).mockImplementation(blocked))
}

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  // Unmount first, so resetting the shared store below does not update mounted hooks.
  cleanup()
  vi.restoreAllMocks()
  // Also drops any in-memory fallback value left by the blocked-storage tests.
  crewViewStore.set(null)
  identityStore.set(null)
  modeStore.set(null)
  localStorage.clear()
})

describe('crewViewStore', () => {
  it('uses the key sq.crewView', () => {
    expect(CREW_VIEW_STORAGE_KEY).toBe(CREW_VIEW_KEY)
    expect(crewViewStore.key).toBe(CREW_VIEW_KEY)
  })

  it('reads as unset (null) when nothing is stored', () => {
    expect(crewViewStore.get()).toBeNull()
  })

  it.each([['all'], ['summary']] as const)('reads a stored %j', (raw) => {
    localStorage.setItem(CREW_VIEW_KEY, raw)
    expect(crewViewStore.get()).toBe(raw)
  })

  it.each(INVALID_VALUES)('reads an invalid stored value (%s: %j) as unset', (_label, raw) => {
    localStorage.setItem(CREW_VIEW_KEY, raw)
    expect(crewViewStore.get()).toBeNull()
  })

  it.each([['all'], ['summary']] as const)('writes %j as the plain string under sq.crewView', (view) => {
    crewViewStore.set(view)
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBe(view)
    expect(crewViewStore.get()).toBe(view)
  })

  it('setting null removes the key', () => {
    localStorage.setItem(CREW_VIEW_KEY, 'summary')
    crewViewStore.set(null)
    expect(localStorage.getItem(CREW_VIEW_KEY)).toBeNull()
    expect(crewViewStore.get()).toBeNull()
  })

  it('a blocked localStorage.getItem reads as unset without throwing', () => {
    localStorage.setItem(CREW_VIEW_KEY, 'summary')
    blockStorage('getItem')
    expect(() => crewViewStore.get()).not.toThrow()
    expect(crewViewStore.get()).toBeNull()
  })

  it('a blocked localStorage.setItem keeps the value in memory for the session without throwing', () => {
    blockStorage('setItem', 'removeItem')
    expect(() => crewViewStore.set('summary')).not.toThrow()
    expect(crewViewStore.get()).toBe('summary')
    expect(() => crewViewStore.set('all')).not.toThrow()
    expect(crewViewStore.get()).toBe('all')
  })
})

describe('useCrewView', () => {
  describe('Default view', () => {
    it('a device that never used the switch gets "all" (All names), and nothing is written', () => {
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe('all')
      expect(localStorage.getItem(CREW_VIEW_KEY)).toBeNull()
    })

    it.each(INVALID_VALUES)('an invalid stored value (%s: %j) is ignored and the default "all" applies', (_label, raw) => {
      localStorage.setItem(CREW_VIEW_KEY, raw)
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe('all')
    })
  })

  describe('View remembered', () => {
    it.each([['all'], ['summary']] as const)('a stored %j is read', (stored) => {
      localStorage.setItem(CREW_VIEW_KEY, stored)
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe(stored)
    })

    it('Summary view: setting "summary" stores it under sq.crewView and updates the view; "all" switches back', () => {
      const { result } = renderHook(() => useCrewView())

      act(() => result.current[1]('summary'))
      expect(result.current[0]).toBe('summary')
      expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('summary')

      act(() => result.current[1]('all'))
      expect(result.current[0]).toBe('all')
      expect(localStorage.getItem(CREW_VIEW_KEY)).toBe('all')
    })

    it('after turning the switch off, reopening the application (a new hook instance) reads "summary"', () => {
      const first = renderHook(() => useCrewView())
      act(() => first.result.current[1]('summary'))
      first.unmount()

      const reopened = renderHook(() => useCrewView())
      expect(reopened.result.current[0]).toBe('summary')
    })
  })

  it('the setter keeps its identity across renders and value changes', () => {
    const { result, rerender } = renderHook(() => useCrewView())
    const setter = result.current[1]
    rerender()
    expect(result.current[1]).toBe(setter)
    act(() => result.current[1]('summary'))
    expect(result.current[1]).toBe(setter)
  })

  it('does not depend on the identity or the mode: changing them keeps the view, and the view never writes them', () => {
    localStorage.setItem(CREW_VIEW_KEY, 'summary')
    const { result } = renderHook(() => useCrewView())

    act(() => identityStore.set({ employeeId: 206 }))
    act(() => modeStore.set('mine'))
    expect(result.current[0]).toBe('summary')

    act(() => identityStore.set(null))
    act(() => modeStore.set(null))
    expect(result.current[0]).toBe('summary')

    act(() => result.current[1]('all'))
    expect(localStorage.getItem('sq.identity')).toBeNull()
    expect(localStorage.getItem('sq.mode.v2')).toBeNull()
  })

  describe('sync', () => {
    it('two hook instances stay in sync', () => {
      const first = renderHook(() => useCrewView())
      const second = renderHook(() => useCrewView())

      act(() => first.result.current[1]('summary'))
      expect(second.result.current[0]).toBe('summary')

      act(() => second.result.current[1]('all'))
      expect(first.result.current[0]).toBe('all')
    })

    it('a storage event from another tab updates the view, including a cleared storage (key null)', () => {
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe('all')

      act(() => {
        localStorage.setItem(CREW_VIEW_KEY, 'summary')
        window.dispatchEvent(new StorageEvent('storage', { key: CREW_VIEW_KEY, newValue: 'summary' }))
      })
      expect(result.current[0]).toBe('summary')

      act(() => {
        localStorage.clear()
        window.dispatchEvent(new StorageEvent('storage', { key: null }))
      })
      expect(result.current[0]).toBe('all')
    })
  })

  describe('blocked localStorage', () => {
    it('getItem throwing reads as the default "all" without throwing', () => {
      localStorage.setItem(CREW_VIEW_KEY, 'summary')
      blockStorage('getItem')
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe('all')
    })

    it('getItem, setItem and removeItem throwing: the view is kept in memory for the session without throwing', () => {
      const [, setItem] = blockStorage('getItem', 'setItem', 'removeItem')
      const { result } = renderHook(() => useCrewView())
      expect(result.current[0]).toBe('all')

      expect(() => act(() => result.current[1]('summary'))).not.toThrow()
      expect(setItem).toHaveBeenCalledWith(CREW_VIEW_KEY, 'summary')
      expect(result.current[0]).toBe('summary')

      expect(() => act(() => result.current[1]('all'))).not.toThrow()
      expect(result.current[0]).toBe('all')
    })
  })
})
