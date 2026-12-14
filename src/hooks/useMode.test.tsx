import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { makeEmployee } from '../test/factories'
import {
  createGate,
  sampleDataset,
  weekDataHandlers,
  type Gate,
  type RecordedRequest,
  type WeekDataset,
} from '../test/weekDataServer'
import { identityStore, modeStore } from './preferences'
import { useIdentity } from './useIdentity'
import { useMode } from './useMode'

/**
 * `useMode` over `localStorage` key `sq.mode` (design.md Decision 9; my-schedule spec "My week
 * mode" and "Switch between My week and Everyone"). The mode applies only when an employee is
 * chosen; otherwise it is "everyone" and cannot be switched.
 *
 * Catalog: 33 Austin Brandt (Active), 34 Maria Lopez (Active), 40 Terminated Worker (Terminated).
 */

const IDENTITY_KEY = 'sq.identity'
const MODE_KEY = 'sq.mode'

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

function renderMode(wrapper = createWrapper()) {
  return renderHook(() => useMode(), { wrapper })
}

/** Both hooks in one component, as a page would use them. */
function renderIdentityAndMode() {
  return renderHook(() => ({ identity: useIdentity(), mode: useMode() }), { wrapper: createWrapper() })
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
  // Also drops any in-memory fallback value left by the blocked-storage test.
  identityStore.set(null)
  modeStore.set(null)
  localStorage.clear()
})
afterAll(() => server.close())

describe('useMode', () => {
  describe('the switch is available only when an employee is chosen', () => {
    it.each([
      ['no identity (first visit)', null],
      ['a skipped identity (continued without choosing)', '{"skipped":true}'],
    ])('with %s the mode is "everyone", canToggle is false and setMode does nothing', (_label, identity) => {
      holdCatalog()
      if (identity !== null) {
        localStorage.setItem(IDENTITY_KEY, identity)
      }
      const { result } = renderMode()

      expect(result.current.mode).toBe('everyone')
      expect(result.current.canToggle).toBe(false)

      act(() => result.current.setMode('mine'))

      expect(localStorage.getItem(MODE_KEY)).toBeNull()
      expect(result.current.mode).toBe('everyone')
    })

    it('a stored "mine" mode is not applied without a chosen employee', () => {
      holdCatalog()
      localStorage.setItem(MODE_KEY, 'mine')

      const { result } = renderMode()

      expect(result.current.mode).toBe('everyone')
      expect(result.current.canToggle).toBe(false)
    })
  })

  describe('My week mode', () => {
    it('My week default: with a chosen employee and no stored mode, the mode is "mine"', () => {
      holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')

      const { result } = renderMode()

      expect(result.current.mode).toBe('mine')
      expect(result.current.canToggle).toBe(true)
    })

    it('First visit: choosing an employee switches from "everyone" to "mine" and enables the switch', () => {
      holdCatalog()
      const { result } = renderIdentityAndMode()
      expect(result.current.mode).toMatchObject({ mode: 'everyone', canToggle: false })

      act(() => result.current.identity.chooseEmployee(33))

      expect(result.current.mode).toMatchObject({ mode: 'mine', canToggle: true })
      expect(localStorage.getItem(MODE_KEY)).toBe('mine')
    })

    it.each([
      ['a capitalized value', 'Everyone'],
      ['an unknown value', 'all'],
      ['a JSON string', '"everyone"'],
      ['an empty string', ''],
    ])('an invalid stored mode (%s: %j) is ignored and the default "mine" applies', (_label, raw) => {
      holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      localStorage.setItem(MODE_KEY, raw)

      const { result } = renderMode()

      expect(result.current.mode).toBe('mine')
    })
  })

  describe('Switch between My week and Everyone', () => {
    it('Switching to Everyone: setMode stores the plain string and updates the mode', () => {
      holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      const { result } = renderMode()

      act(() => result.current.setMode('everyone'))

      expect(localStorage.getItem(MODE_KEY)).toBe('everyone')
      expect(result.current.mode).toBe('everyone')

      act(() => result.current.setMode('mine'))

      expect(localStorage.getItem(MODE_KEY)).toBe('mine')
      expect(result.current.mode).toBe('mine')
    })

    it('Mode remembered: after last using "Everyone", reopening the application opens in "Everyone"', async () => {
      serveCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      const first = renderMode()
      act(() => first.result.current.setMode('everyone'))
      first.unmount()

      const reopened = renderIdentityAndMode()

      expect(reopened.result.current.mode).toMatchObject({ mode: 'everyone', canToggle: true })
      // Still "everyone" once the catalog has confirmed the employee.
      await waitFor(() => expect(reopened.result.current.identity.employee?.employeesId).toBe(33))
      expect(reopened.result.current.identity.isValidated).toBe(true)
      expect(reopened.result.current.mode).toMatchObject({ mode: 'everyone', canToggle: true })
    })

    it('Changing the employee: picking a different employee sets the mode back to "mine"', async () => {
      serveCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      localStorage.setItem(MODE_KEY, 'everyone')
      const { result } = renderIdentityAndMode()
      await waitFor(() => expect(result.current.identity.employee?.employeesId).toBe(33))
      expect(result.current.mode.mode).toBe('everyone')

      act(() => result.current.identity.chooseEmployee(34))

      expect(result.current.mode).toMatchObject({ mode: 'mine', canToggle: true })
      expect(result.current.identity.identity).toEqual({ employeeId: 34 })
      expect(localStorage.getItem(MODE_KEY)).toBe('mine')
    })

    it('Remembered employee no longer active: once the catalog loads, the mode is "everyone" and cannot be switched', async () => {
      const gate = holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":40}')
      const { result } = renderMode()
      expect(result.current.canToggle).toBe(true)

      gate.open()

      await waitFor(() => expect(result.current.canToggle).toBe(false))
      expect(result.current.mode).toBe('everyone')
    })
  })

  describe('sync', () => {
    it('two hook instances reading sq.mode stay in sync', () => {
      holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      const wrapper = createWrapper()
      const first = renderMode(wrapper)
      const second = renderMode(wrapper)

      act(() => first.result.current.setMode('everyone'))

      expect(second.result.current.mode).toBe('everyone')
    })

    it('a storage event from another tab updates the mode, including a cleared storage (key null)', () => {
      holdCatalog()
      localStorage.setItem(IDENTITY_KEY, '{"employeeId":33}')
      const { result } = renderMode()
      expect(result.current.mode).toBe('mine')

      act(() => {
        localStorage.setItem(MODE_KEY, 'everyone')
        window.dispatchEvent(new StorageEvent('storage', { key: MODE_KEY, newValue: 'everyone' }))
      })
      expect(result.current.mode).toBe('everyone')

      act(() => {
        localStorage.clear()
        window.dispatchEvent(new StorageEvent('storage', { key: null }))
      })
      expect(result.current.mode).toBe('everyone')
      expect(result.current.canToggle).toBe(false)
    })

    it('another tab choosing an employee enables the switch here', () => {
      holdCatalog()
      const { result } = renderMode()
      expect(result.current.canToggle).toBe(false)

      act(() => {
        localStorage.setItem(IDENTITY_KEY, '{"employeeId":34}')
        window.dispatchEvent(new StorageEvent('storage', { key: IDENTITY_KEY, newValue: '{"employeeId":34}' }))
      })

      expect(result.current.canToggle).toBe(true)
      expect(result.current.mode).toBe('mine')
    })
  })

  describe('blocked localStorage', () => {
    it('keeps the mode in memory for the session without throwing', () => {
      holdCatalog()
      const blocked = () => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      }
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
      const { result } = renderIdentityAndMode()

      expect(() => act(() => result.current.identity.chooseEmployee(33))).not.toThrow()
      expect(result.current.mode).toMatchObject({ mode: 'mine', canToggle: true })

      expect(() => act(() => result.current.mode.setMode('everyone'))).not.toThrow()
      expect(result.current.mode.mode).toBe('everyone')
    })
  })
})
