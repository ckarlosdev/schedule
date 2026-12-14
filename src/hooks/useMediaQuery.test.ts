import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from './useMediaQuery'

/**
 * `useMediaQuery` (design.md Decision 7, layout switch at 768px) with a controllable
 * `window.matchMedia`. Like a browser, every `matchMedia(query)` call returns a new
 * `MediaQueryList` object, and all lists for the same query share its match state and listeners.
 */

type Listener = () => void

interface FakeMedia {
  matchMedia: (query: string) => MediaQueryList
  /** Sets whether `query` matches and fires `change` on its listeners when it changed. */
  setMatches: (query: string, matches: boolean) => void
  listenerCount: (query: string) => number
  calls: string[]
}

function createFakeMedia(initial: Record<string, boolean>, { legacyOnly = false } = {}): FakeMedia {
  const matchesByQuery = new Map(Object.entries(initial))
  const listenersByQuery = new Map<string, Set<Listener>>()
  const calls: string[] = []

  const listenersOf = (query: string) => {
    let listeners = listenersByQuery.get(query)
    if (!listeners) {
      listeners = new Set()
      listenersByQuery.set(query, listeners)
    }
    return listeners
  }

  const matchMedia = (query: string): MediaQueryList => {
    calls.push(query)
    const add = (_type: string, listener: Listener) => listenersOf(query).add(listener)
    const remove = (_type: string, listener: Listener) => listenersOf(query).delete(listener)
    const list = {
      media: query,
      get matches() {
        return matchesByQuery.get(query) ?? false
      },
      onchange: null,
      addListener: (listener: Listener) => listenersOf(query).add(listener),
      removeListener: (listener: Listener) => listenersOf(query).delete(listener),
      dispatchEvent: () => true,
      ...(legacyOnly ? {} : { addEventListener: add, removeEventListener: remove }),
    }
    return list as unknown as MediaQueryList
  }

  return {
    matchMedia,
    setMatches: (query, matches) => {
      if ((matchesByQuery.get(query) ?? false) === matches) {
        return
      }
      matchesByQuery.set(query, matches)
      for (const listener of [...listenersOf(query)]) {
        listener()
      }
    },
    listenerCount: (query) => listenersOf(query).size,
    calls,
  }
}

const WIDE = '(min-width: 768px)'
const DARK = '(prefers-color-scheme: dark)'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useMediaQuery', () => {
  it.each([true, false])('returns the initial match (%s)', (matches) => {
    const media = createFakeMedia({ [WIDE]: matches })
    vi.stubGlobal('matchMedia', media.matchMedia)

    const { result } = renderHook(() => useMediaQuery(WIDE))

    expect(result.current).toBe(matches)
    expect(media.calls).toContain(WIDE)
  })

  it('updates when the match changes (the window is resized across 768px)', () => {
    const media = createFakeMedia({ [WIDE]: false })
    vi.stubGlobal('matchMedia', media.matchMedia)
    const { result } = renderHook(() => useMediaQuery(WIDE))
    expect(result.current).toBe(false)

    act(() => media.setMatches(WIDE, true))
    expect(result.current).toBe(true)

    act(() => media.setMatches(WIDE, false))
    expect(result.current).toBe(false)
  })

  it('subscribes once and unsubscribes on unmount', () => {
    const media = createFakeMedia({ [WIDE]: false })
    vi.stubGlobal('matchMedia', media.matchMedia)
    const { unmount } = renderHook(() => useMediaQuery(WIDE))
    expect(media.listenerCount(WIDE)).toBe(1)

    unmount()

    expect(media.listenerCount(WIDE)).toBe(0)
  })

  it('follows a new query and unsubscribes from the old one', () => {
    const media = createFakeMedia({ [WIDE]: false, [DARK]: true })
    vi.stubGlobal('matchMedia', media.matchMedia)
    const { result, rerender } = renderHook(({ query }: { query: string }) => useMediaQuery(query), {
      initialProps: { query: WIDE },
    })
    expect(result.current).toBe(false)

    rerender({ query: DARK })

    expect(result.current).toBe(true)
    expect(media.listenerCount(WIDE)).toBe(0)
    expect(media.listenerCount(DARK)).toBe(1)

    act(() => media.setMatches(DARK, false))
    expect(result.current).toBe(false)
  })

  it('uses the deprecated addListener API when addEventListener is missing (Safari before 14)', () => {
    const media = createFakeMedia({ [WIDE]: false }, { legacyOnly: true })
    vi.stubGlobal('matchMedia', media.matchMedia)
    const { result, unmount } = renderHook(() => useMediaQuery(WIDE))
    expect(media.listenerCount(WIDE)).toBe(1)

    act(() => media.setMatches(WIDE, true))
    expect(result.current).toBe(true)

    unmount()
    expect(media.listenerCount(WIDE)).toBe(0)
  })

  it('returns false, without throwing, when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined)

    const { result, unmount } = renderHook(() => useMediaQuery(WIDE))

    expect(result.current).toBe(false)
    expect(() => unmount()).not.toThrow()
  })
})
