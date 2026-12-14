import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/*
 * jsdom gaps used by the overlay atoms (design.md Decision 8). Each polyfill is installed only when
 * the environment lacks the API, so it never replaces a real implementation.
 * - cmdk (`Command`): `ResizeObserver` in the list and `scrollIntoView` on the selected item.
 * - Vaul (`Sheet`): pointer capture on drag start. Vaul's `window.matchMedia` call is stubbed in
 *   its own test file, because the `useMediaQuery` tests rely on controlling `matchMedia` themselves.
 */
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverPolyfill {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverPolyfill as unknown as typeof ResizeObserver
}

if (typeof Element !== 'undefined') {
  const proto = Element.prototype
  if (typeof proto.scrollIntoView !== 'function') {
    proto.scrollIntoView = function scrollIntoView() {}
  }
  if (typeof proto.setPointerCapture !== 'function') {
    proto.setPointerCapture = function setPointerCapture() {}
  }
  if (typeof proto.releasePointerCapture !== 'function') {
    proto.releasePointerCapture = function releasePointerCapture() {}
  }
  if (typeof proto.hasPointerCapture !== 'function') {
    proto.hasPointerCapture = function hasPointerCapture() {
      return false
    }
  }
}

afterEach(() => {
  cleanup()
})
