import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  countRequests,
  createGate,
  sampleDataset,
  weekDataHandlers,
  type RecordedRequest,
} from '../test/weekDataServer'
import { useCatalogs } from './useCatalogs'
import { useWeekData } from './useWeekData'

/**
 * `useCatalogs` (task 10.5): the job and employee catalogs for the header search and the filter
 * label, sharing the catalog queries with `useWeekData`. `hasEmployees` gates the first-visit
 * picker (task 10.4), so it must turn true only once the employee catalog has data.
 */

const server = setupServer()
let requests: RecordedRequest[]
let client: QueryClient

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => {
  requests = []
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(() => {
  server.resetHandlers()
  client.clear()
})
afterAll(() => server.close())

describe('useCatalogs', () => {
  it('returns empty lists and hasEmployees false until the catalogs load', async () => {
    const gate = createGate()
    server.use(
      ...weekDataHandlers(sampleDataset(), requests, {
        employees: async () => {
          await gate.promise
          return HttpResponse.json(sampleDataset().employees)
        },
      }),
    )
    const { result } = renderHook(() => useCatalogs(), { wrapper })
    expect(result.current.jobs).toEqual([])
    expect(result.current.employees).toEqual([])
    expect(result.current.hasEmployees).toBe(false)

    // The job catalog alone does not make hasEmployees true.
    await waitFor(() => expect(result.current.jobs).toHaveLength(2))
    expect(result.current.hasEmployees).toBe(false)

    gate.open()
    await waitFor(() => expect(result.current.hasEmployees).toBe(true))
    expect(result.current.employees.map((employee) => employee.employeesId)).toEqual([33, 34])
  })

  it('keeps the same empty list instances across renders while loading', () => {
    const gate = createGate()
    server.use(
      ...weekDataHandlers(sampleDataset(), requests, {
        jobs: async () => {
          await gate.promise
          return HttpResponse.json([])
        },
        employees: async () => {
          await gate.promise
          return HttpResponse.json([])
        },
      }),
    )
    const { result, rerender } = renderHook(() => useCatalogs(), { wrapper })
    const first = result.current
    rerender()
    expect(result.current.jobs).toBe(first.jobs)
    expect(result.current.employees).toBe(first.employees)
    gate.open()
  })

  it('stays hasEmployees false when the employee catalog fails', async () => {
    server.use(
      ...weekDataHandlers(sampleDataset(), requests, {
        employees: () => HttpResponse.json({ message: 'boom' }, { status: 500 }),
      }),
    )
    const { result } = renderHook(() => useCatalogs(), { wrapper })
    await waitFor(() => expect(countRequests(requests, 'employees')).toBe(1))
    await waitFor(() => expect(result.current.jobs).toHaveLength(2))
    expect(result.current.hasEmployees).toBe(false)
    expect(result.current.employees).toEqual([])
  })

  it('treats an empty employee catalog as loaded (hasEmployees true)', async () => {
    server.use(...weekDataHandlers({ ...sampleDataset(), employees: [] }, requests))
    const { result } = renderHook(() => useCatalogs(), { wrapper })
    await waitFor(() => expect(result.current.hasEmployees).toBe(true))
    expect(result.current.employees).toEqual([])
  })

  it('shares the catalog queries with useWeekData: no request of its own', async () => {
    server.use(...weekDataHandlers(sampleDataset(), requests))
    const { result } = renderHook(
      () => ({ catalogs: useCatalogs(), week: useWeekData('2026-11-29') }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.week.days).toBeDefined())
    expect(result.current.catalogs.hasEmployees).toBe(true)
    expect(countRequests(requests, 'jobs')).toBe(1)
    expect(countRequests(requests, 'employees')).toBe(1)
  })
})
