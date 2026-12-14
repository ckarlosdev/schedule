import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { employeesQuery } from '../api/queries'
import type { Employee } from '../api/types'
import type { Identity } from '../lib/schedule'
import { identityStore, modeStore } from './preferences'
import { useStoredValue } from './storedValue'

export interface IdentityState {
  /** The chosen employee, an explicit skip, or `null` when the picker should be shown. */
  identity: Identity | null
  /** The chosen employee's catalog record, once the catalog has loaded. */
  employee: Employee | null
  /**
   * False while a chosen employee is kept tentatively because the catalog has not loaded yet.
   * True once it has been checked, and always true for `null` or a skip (nothing to check).
   */
  isValidated: boolean
  /** Remembers the employee and switches the mode to "My week". */
  chooseEmployee: (employeeId: number) => void
  /** Remembers that the user continued without choosing ("Everyone", no picker on this device). */
  skip: () => void
  /** Forgets the identity, so the picker is shown again. */
  clear: () => void
}

/**
 * The employee chosen on this device (`sq.identity`, design.md Decision 9). Once the employee
 * catalog has data, a stored employee that is missing from it or not "Active" is cleared, which
 * reopens the picker. The catalog query is shared with `useWeekData`.
 */
export function useIdentity(): IdentityState {
  const stored = useStoredValue(identityStore)
  const { data: employees } = useQuery(employeesQuery())

  const storedEmployeeId = stored !== null && 'employeeId' in stored ? stored.employeeId : null
  const employee = useMemo(
    () =>
      storedEmployeeId === null || employees === undefined
        ? null
        : (employees.find((candidate) => candidate.employeesId === storedEmployeeId) ?? null),
    [employees, storedEmployeeId],
  )
  const catalogLoaded = employees !== undefined
  const isRejected = storedEmployeeId !== null && catalogLoaded && employee?.status !== 'Active'

  // Clearing the stored value is a write to an external store, not React state.
  useEffect(() => {
    if (isRejected) {
      identityStore.set(null)
    }
  }, [isRejected])

  const chooseEmployee = useCallback((employeeId: number) => {
    if (!Number.isSafeInteger(employeeId) || employeeId <= 0) {
      return
    }
    identityStore.set({ employeeId })
    modeStore.set('mine')
  }, [])
  const skip = useCallback(() => identityStore.set({ skipped: true }), [])
  const clear = useCallback(() => identityStore.set(null), [])

  return {
    // A rejected employee reads as `null` right away, before the effect clears the storage.
    identity: isRejected ? null : stored,
    employee: isRejected ? null : employee,
    isValidated: storedEmployeeId === null || catalogLoaded,
    chooseEmployee,
    skip,
    clear,
  }
}
