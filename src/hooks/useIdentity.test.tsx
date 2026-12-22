import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { makeEmployee } from '../test/factories'
import {
  countRequests,
  createGate,
  sampleDataset,
  weekDataHandlers,
  type Gate,
  type RecordedRequest,
  type WeekDataset,
} from '../test/weekDataServer'
import { identityStore, modeStore } from './preferences'
import { useIdentity } from './useIdentity'

/**
 * `useIdentity` over `localStorage` key `sq.identity` (base design.md Decision 9, amended by change
 * quieter-start-and-day-nav Decisions 2 and 6; my-schedule spec "Identify the user from the identity
 * menu" and "Remember the chosen employee"). `chooseEmployee` never writes the mode. The employee
 * catalog comes from MSW, like the `useWeekData` tests, with the app's real query client.
 *
 * Catalog: 33 Austin Brandt (Active), 34 Maria Lopez (Active), 40 Terminated Worker (Terminated).
 */

const IDENTITY_KEY = 'sq.identity'
const MODE_KEY = 'sq.mode.v2'
const LEGACY_MODE_KEY = 'sq.mode'

const server = setupServer()
let requests: RecordedRequest[]
let clients: QueryClient[]
let gates: Gate[]

function dataset(): WeekDataset {
  const base = sampleDataset()
  return {
    ...base,
    employees: [
      ...base.employees,
      makeEmployee({ employeesId: 40, firstName: 'Terminated', lastName: 'Worker', status: 'Terminated' }),
    ],
  }
}

function serveCatalog(overrides?: Parameters<typeof weekDataHandlers>[2]) {
  server.use(...weekDataHandlers(dataset(), requests, overrides))
}

/** Holds the employee catalog response until the returned gate is opened. */
function holdCatalog(): Gate {
  const gate = createGate()
  gates.push(gate)
  const employees = dataset().employees
  serveCatalog({
    employees: async () => {
      await gate.promise
      return HttpResponse.json(employees)
    },
  })
  return gate
}

function createWrapper() {
  const client = createQueryClient()
  clients.push(client)
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

function renderIdentity(wrapper = createWrapper()) {
  return renderHook(() => useIdentity(), { wrapper })
}

function storeIdentity(raw: string) {
  localStorage.setItem(IDENTITY_KEY, raw)
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => {
  requests = []
  clients = []
  gates = []
  localStorage.clear()
})
afterEach(() => {
  // Unmount first, so resetting the shared stores below does not update mounted hooks.
  cleanup()
  for (const gate of gates) {
    gate.open()
  }
  for (const client of clients) {
    client.clear()
  }
  server.resetHandlers()
  vi.restoreAllMocks()
  // Also drops any in-memory fallback value left by the blocked-storage tests.
  identityStore.set(null)
  modeStore.set(null)
  localStorage.clear()
})
afterAll(() => server.close())

describe('useIdentity', () => {
  describe('Identify the user from the identity menu', () => {
    it('First visit: with nothing stored the identity is null (reads as "Not set"), and there is nothing to validate', () => {
      holdCatalog()

      const { result } = renderIdentity()

      expect(result.current.identity).toBeNull()
      expect(result.current.employee).toBeNull()
      expect(result.current.isValidated).toBe(true)
    })

    it('Continuing without choosing: skip() stores {"skipped":true}, kept after the catalog loads', async () => {
      serveCatalog()
      const { result } = renderIdentity()

      act(() => result.current.skip())

      expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"skipped":true}')
      expect(result.current.identity).toEqual({ skipped: true })
      expect(result.current.employee).toBeNull()
      expect(result.current.isValidated).toBe(true)

      await waitFor(() => expect(countRequests(requests, 'employees')).toBe(1))
      expect(result.current.identity).toEqual({ skipped: true })
    })

    it('Continuing without choosing: a stored skip is restored on the next visit, validated without the catalog', () => {
      holdCatalog()
      storeIdentity('{"skipped":true}')

      const { result } = renderIdentity()

      expect(result.current.identity).toEqual({ skipped: true })
      expect(result.current.isValidated).toBe(true)
    })
  })

  describe('Remember the chosen employee', () => {
    it('chooseEmployee(33) stores {"employeeId":33}, writes no mode and resolves the catalog record', async () => {
      serveCatalog()
      const { result } = renderIdentity()

      act(() => result.current.chooseEmployee(33))

      expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"employeeId":33}')
      expect(localStorage.getItem(MODE_KEY)).toBeNull()
      expect(localStorage.getItem(LEGACY_MODE_KEY)).toBeNull()
      expect(result.current.identity).toEqual({ employeeId: 33 })

      await waitFor(() => expect(result.current.employee).not.toBeNull())
      expect(result.current.employee).toMatchObject({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt' })
      expect(result.current.isValidated).toBe(true)
    })

    it('Returning visit: a stored active employee is restored at once and resolves to its catalog record', async () => {
      const gate = holdCatalog()
      storeIdentity('{"employeeId":33}')

      const { result } = renderIdentity()

      // Kept tentatively while the catalog loads: no picker flash.
      expect(result.current.identity).toEqual({ employeeId: 33 })
      expect(result.current.employee).toBeNull()
      expect(result.current.isValidated).toBe(false)

      gate.open()
      await waitFor(() => expect(result.current.isValidated).toBe(true))

      expect(result.current.identity).toEqual({ employeeId: 33 })
      expect(result.current.employee).toMatchObject({ employeesId: 33, firstName: 'Austin', status: 'Active' })
      expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"employeeId":33}')
    })

    it.each([['everyone'], ['mine']])(
      'Changing the employee: chooseEmployee(34) replaces the stored employee and leaves the stored mode (%s) alone',
      async (mode) => {
        serveCatalog()
        storeIdentity('{"employeeId":33}')
        localStorage.setItem(MODE_KEY, mode)
        const { result } = renderIdentity()
        await waitFor(() => expect(result.current.employee?.employeesId).toBe(33))

        act(() => result.current.chooseEmployee(34))

        expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"employeeId":34}')
        expect(localStorage.getItem(MODE_KEY)).toBe(mode)
        expect(result.current.identity).toEqual({ employeeId: 34 })
        expect(result.current.employee).toMatchObject({ employeesId: 34, firstName: 'Maria', lastName: 'Lopez' })
      },
    )

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('chooseEmployee(%s) is ignored', (id) => {
      holdCatalog()
      storeIdentity('{"skipped":true}')
      const { result } = renderIdentity()

      act(() => result.current.chooseEmployee(id))

      expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"skipped":true}')
      expect(localStorage.getItem(MODE_KEY)).toBeNull()
      expect(result.current.identity).toEqual({ skipped: true })
    })

    it('clear() removes the stored identity', async () => {
      serveCatalog()
      storeIdentity('{"employeeId":33}')
      const { result } = renderIdentity()
      await waitFor(() => expect(result.current.employee).not.toBeNull())

      act(() => result.current.clear())

      expect(localStorage.getItem(IDENTITY_KEY)).toBeNull()
      expect(result.current.identity).toBeNull()
      expect(result.current.employee).toBeNull()
      expect(result.current.isValidated).toBe(true)
    })
  })

  describe('Remembered employee no longer active', () => {
    it.each([
      ['not "Active" (Terminated)', 40],
      ['missing from the employee catalog', 99],
    ])('a remembered employee %s is reset once the catalog loads (no picker; it reads as "Not set")', async (_label, id) => {
      const gate = holdCatalog()
      storeIdentity(JSON.stringify({ employeeId: id }))

      const { result } = renderIdentity()

      // Before the catalog loads, the identity is kept tentatively.
      expect(result.current.identity).toEqual({ employeeId: id })
      expect(result.current.isValidated).toBe(false)

      gate.open()
      await waitFor(() => expect(result.current.isValidated).toBe(true))

      expect(result.current.identity).toBeNull()
      expect(result.current.employee).toBeNull()
      await waitFor(() => expect(localStorage.getItem(IDENTITY_KEY)).toBeNull())
    })

    it('the rejected employee never resolves to a record once the catalog has data', async () => {
      serveCatalog()
      storeIdentity('{"employeeId":40}')
      const seen: unknown[] = []

      const { result } = renderHook(
        () => {
          const state = useIdentity()
          if (state.isValidated) {
            seen.push(state.identity)
          }
          return state
        },
        { wrapper: createWrapper() },
      )
      await waitFor(() => expect(localStorage.getItem(IDENTITY_KEY)).toBeNull())

      expect(result.current.identity).toBeNull()
      expect(seen.length).toBeGreaterThan(0)
      expect(seen.every((identity) => identity === null)).toBe(true)
    })

    it('an active employee is kept while a terminated one is reset (only the stored employee matters)', async () => {
      serveCatalog()
      storeIdentity('{"employeeId":34}')

      const { result } = renderIdentity()
      await waitFor(() => expect(result.current.isValidated).toBe(true))

      expect(result.current.identity).toEqual({ employeeId: 34 })
      expect(localStorage.getItem(IDENTITY_KEY)).toBe('{"employeeId":34}')
    })
  })

  describe('stored value validation', () => {
    it.each([
      ['corrupt JSON', '{oops'],
      ['an empty string', ''],
      ['JSON null', 'null'],
      ['a bare number', '33'],
      ['a string', '"33"'],
      ['an array', '[]'],
      ['an empty object', '{}'],
      ['a string id', '{"employeeId":"33"}'],
      ['a zero id', '{"employeeId":0}'],
      ['a negative id', '{"employeeId":-1}'],
      ['a decimal id', '{"employeeId":1.5}'],
      ['skipped false', '{"skipped":false}'],
      ['skipped as a string', '{"skipped":"true"}'],
    ])('%s (%j) in sq.identity reads as null, without throwing', (_label, raw) => {
      holdCatalog()
      storeIdentity(raw)

      const { result } = renderIdentity()

      expect(result.current.identity).toBeNull()
      expect(result.current.employee).toBeNull()
      expect(result.current.isValidated).toBe(true)
    })
  })

  describe('sync', () => {
    it('two hook instances reading sq.identity stay in sync', () => {
      holdCatalog()
      const wrapper = createWrapper()
      const first = renderIdentity(wrapper)
      const second = renderIdentity(wrapper)

      act(() => first.result.current.chooseEmployee(33))
      expect(second.result.current.identity).toEqual({ employeeId: 33 })

      act(() => second.result.current.skip())
      expect(first.result.current.identity).toEqual({ skipped: true })

      act(() => first.result.current.clear())
      expect(second.result.current.identity).toBeNull()
    })

    it('a storage event from another tab updates the identity', () => {
      holdCatalog()
      const { result } = renderIdentity()

      act(() => {
        localStorage.setItem(IDENTITY_KEY, '{"skipped":true}')
        window.dispatchEvent(new StorageEvent('storage', { key: IDENTITY_KEY, newValue: '{"skipped":true}' }))
      })
      expect(result.current.identity).toEqual({ skipped: true })

      act(() => {
        localStorage.setItem(IDENTITY_KEY, '{"employeeId":34}')
        window.dispatchEvent(new StorageEvent('storage', { key: IDENTITY_KEY, newValue: '{"employeeId":34}' }))
      })
      expect(result.current.identity).toEqual({ employeeId: 34 })
    })

    it('a storage event with key null (another tab cleared the storage) updates the identity', () => {
      holdCatalog()
      storeIdentity('{"skipped":true}')
      const { result } = renderIdentity()
      expect(result.current.identity).toEqual({ skipped: true })

      act(() => {
        localStorage.clear()
        window.dispatchEvent(new StorageEvent('storage', { key: null }))
      })

      expect(result.current.identity).toBeNull()
    })
  })

  describe('blocked localStorage', () => {
    it('falls back to memory for the session without throwing', async () => {
      serveCatalog()
      const blocked = () => {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      }
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)

      const { result } = renderIdentity()
      expect(result.current.identity).toBeNull()

      expect(() => act(() => result.current.chooseEmployee(33))).not.toThrow()
      expect(result.current.identity).toEqual({ employeeId: 33 })

      await waitFor(() => expect(result.current.employee?.employeesId).toBe(33))

      expect(() => act(() => result.current.clear())).not.toThrow()
      expect(result.current.identity).toBeNull()
    })
  })
})
