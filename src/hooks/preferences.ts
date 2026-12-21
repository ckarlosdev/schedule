import type { Identity, Mode } from '../lib/schedule'
import { createStoredValue } from './storedValue'

/** Device preferences in `localStorage` (design.md Decision 9), shared by `useIdentity` and `useMode`. */

export const IDENTITY_STORAGE_KEY = 'sq.identity'
export const MODE_STORAGE_KEY = 'sq.mode.v2'

/**
 * The mode key of the previous version, which wrote `mine` automatically on every employee pick, so
 * its value cannot tell the user's own choice from that default. It is removed once per page load,
 * so every device starts in "Everyone" under `sq.mode.v2` (design.md Decision 2).
 */
export const LEGACY_MODE_STORAGE_KEY = 'sq.mode'

/** Same guard as the stored values: an unavailable `localStorage` (or no `window`) is ignored. */
function removeLegacyMode(): void {
  try {
    window.localStorage.removeItem(LEGACY_MODE_STORAGE_KEY)
  } catch {
    // Storage blocked, disabled or absent: there is nothing to reset.
  }
}

removeLegacyMode()

/** Accepts only `{ employeeId: <positive integer> }` or `{ skipped: true }` (JSON). */
function parseIdentity(raw: string): Identity | null {
  const value: unknown = JSON.parse(raw)
  if (typeof value !== 'object' || value === null) {
    return null
  }
  if ('employeeId' in value && typeof value.employeeId === 'number') {
    const { employeeId } = value
    return Number.isSafeInteger(employeeId) && employeeId > 0 ? { employeeId } : null
  }
  if ('skipped' in value && value.skipped === true) {
    return { skipped: true }
  }
  return null
}

/** Accepts only the plain strings `mine` and `everyone`. */
function parseMode(raw: string): Mode | null {
  return raw === 'mine' || raw === 'everyone' ? raw : null
}

/** `sq.identity`: JSON `{ "employeeId": 33 }` or `{ "skipped": true }`. */
export const identityStore = createStoredValue<Identity>(IDENTITY_STORAGE_KEY, {
  parse: parseIdentity,
  serialize: (identity) => JSON.stringify(identity),
})

/** `sq.mode.v2`: the plain string `mine` or `everyone`. */
export const modeStore = createStoredValue<Mode>(MODE_STORAGE_KEY, {
  parse: parseMode,
  serialize: (mode) => mode,
})
