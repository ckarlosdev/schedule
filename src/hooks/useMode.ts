import { useCallback } from 'react'
import type { Mode } from '../lib/schedule'
import { modeStore } from './preferences'
import { useStoredValue } from './storedValue'
import { useIdentity } from './useIdentity'

export interface ModeState {
  /** The effective mode: always "everyone" unless an employee is chosen. */
  mode: Mode
  /** Remembers the mode on the device; ignored while `canToggle` is false. */
  setMode: (mode: Mode) => void
  /** True only when an employee is chosen (not when the identity is unset or skipped). */
  canToggle: boolean
}

/**
 * "My week" / "Everyone" (`sq.mode.v2`, design.md Decision 9 as amended). With a chosen employee the
 * stored mode applies, defaulting to "Everyone"; without one the mode is "everyone" and cannot be
 * switched. Only the switch (`setMode`) writes the stored mode.
 */
export function useMode(): ModeState {
  const { identity } = useIdentity()
  const stored = useStoredValue(modeStore)
  const canToggle = identity !== null && 'employeeId' in identity

  const setMode = useCallback(
    (mode: Mode) => {
      if (canToggle) {
        modeStore.set(mode)
      }
    },
    [canToggle],
  )

  return { mode: canToggle ? (stored ?? 'everyone') : 'everyone', setMode, canToggle }
}
