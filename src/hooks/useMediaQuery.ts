import { useCallback, useSyncExternalStore } from 'react'

function canMatchMedia(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
}

/**
 * Whether a CSS media query matches, e.g. `useMediaQuery('(min-width: 768px)')` for the layout
 * switch (design.md Decision 7). Re-renders when the match changes. Returns false when
 * `matchMedia` is unavailable (jsdom, very old browsers).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!canMatchMedia()) {
        return () => {}
      }
      const list = window.matchMedia(query)
      if (typeof list.addEventListener === 'function') {
        list.addEventListener('change', onChange)
        return () => list.removeEventListener('change', onChange)
      }
      // Safari before 14 only supports the deprecated listener API.
      list.addListener(onChange)
      return () => list.removeListener(onChange)
    },
    [query],
  )

  const getSnapshot = useCallback(() => canMatchMedia() && window.matchMedia(query).matches, [query])

  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
