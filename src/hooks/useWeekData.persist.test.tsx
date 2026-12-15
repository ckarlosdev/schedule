import { QueryClient, useQueryClient } from '@tanstack/react-query'
import { persistQueryClientSave } from '@tanstack/react-query-persist-client'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { queryKeys } from '../api/queries'
import { QueryProvider } from '../api/QueryProvider'
import { createCatalogPersister, QUERY_CACHE_STORAGE_KEY, shouldDehydrateQuery } from '../api/queryClient'
import type { Employee, Job } from '../api/types'
import { makeEmployee, makeJob } from '../test/factories'
import {
  countRequests,
  createGate,
  sampleDataset,
  weekDataHandlers,
  type Endpoint,
  type Gate,
  type RecordedRequest,
} from '../test/weekDataServer'
import { useWeekData } from './useWeekData'

/**
 * Requirement "Persist catalogs on the device" (schedule-data spec) and design.md Decision 3:
 * the real `QueryProvider` (PersistQueryClientProvider + async localStorage persister under
 * 'sq.queryCache', maxAge 7 days, catalogs only) around `useWeekData`.
 *
 * The stored cache is produced with the app's own persister (`createCatalogPersister` +
 * `persistQueryClientSave` + `shouldDehydrateQuery`). Gateway responses are held by a gate the
 * test opens by hand, so "before the network responds" is deterministic rather than timed.
 */

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const RETRY_WAIT = { timeout: 5000 }
const PERSIST_WAIT = { timeout: 5000 }

const STORED_JOBS: Job[] = [
  makeJob({ jobsId: 157, number: '2559', name: 'Smith Residence', address: '12 Oak Ave' }),
  makeJob({ jobsId: 402, number: '2402', name: 'Oak Plaza', address: '40 Plaza Rd' }),
]
const STORED_EMPLOYEES: Employee[] = [
  makeEmployee({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt', title: 'Supervisor' }),
  makeEmployee({ employeesId: 34, firstName: 'Maria', lastName: 'Lopez', title: 'Labor' }),
]
const FRESH_JOBS: Job[] = [
  makeJob({ jobsId: 157, number: '2559', name: 'Smith Residence Annex', address: '14 Oak Ave' }),
  makeJob({ jobsId: 402, number: '2402', name: 'Oak Plaza', address: '40 Plaza Rd' }),
]
const FRESH_EMPLOYEES: Employee[] = [
  makeEmployee({ employeesId: 33, firstName: 'Austin', lastName: 'Brandt-Cole', title: 'Supervisor' }),
  makeEmployee({ employeesId: 34, firstName: 'Maria', lastName: 'Lopez', title: 'Labor' }),
]

const server = setupServer()
let requests: RecordedRequest[]
let gates: Gate[]

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => {
  requests = []
  gates = []
  localStorage.clear()
})
afterEach(() => {
  for (const gate of gates) {
    gate.open()
  }
  server.resetHandlers()
})
afterAll(() => server.close())

function freshDataset() {
  return { ...sampleDataset(), jobs: FRESH_JOBS, employees: FRESH_EMPLOYEES }
}

/** Answers the gateway with the fresh catalogs only once `gate` is opened. */
function slowGateway(gate: Gate, responded: Endpoint[]) {
  return {
    jobs: async () => {
      await gate.promise
      responded.push('jobs')
      return HttpResponse.json(FRESH_JOBS)
    },
    employees: async () => {
      await gate.promise
      responded.push('employees')
      return HttpResponse.json(FRESH_EMPLOYEES)
    },
  }
}

function heldGate(): Gate {
  const gate = createGate()
  gates.push(gate)
  return gate
}

/** Writes catalogs to localStorage exactly as the app's persister does after a previous visit. */
async function storeCatalogsFromPreviousVisit({ fetchedAgo, savedAgo = 0 }: { fetchedAgo: number; savedAgo?: number }) {
  const previousVisit = new QueryClient()
  previousVisit.setQueryData(queryKeys.jobs(), STORED_JOBS, { updatedAt: Date.now() - fetchedAgo })
  previousVisit.setQueryData(queryKeys.employees(), STORED_EMPLOYEES, { updatedAt: Date.now() - fetchedAgo })
  await persistQueryClientSave({
    queryClient: previousVisit,
    persister: createCatalogPersister(),
    dehydrateOptions: { shouldDehydrateQuery },
  })
  previousVisit.clear()

  const raw = localStorage.getItem(QUERY_CACHE_STORAGE_KEY)
  expect(raw, 'the stored cache was written').not.toBeNull()
  if (savedAgo > 0) {
    const persisted = JSON.parse(raw ?? '{}') as { timestamp: number }
    localStorage.setItem(QUERY_CACHE_STORAGE_KEY, JSON.stringify({ ...persisted, timestamp: Date.now() - savedAgo }))
  }
}

function renderWithQueryProvider(weekStart: string) {
  return renderHook(() => ({ week: useWeekData(weekStart), client: useQueryClient() }), { wrapper: QueryProvider })
}

interface StoredCache {
  timestamp: number
  clientState: { queries: { queryKey: unknown[]; state: { data: unknown } }[] }
}

function readStoredCache(): StoredCache | null {
  const raw = localStorage.getItem(QUERY_CACHE_STORAGE_KEY)
  return raw ? (JSON.parse(raw) as StoredCache) : null
}

function mondayView(days: ReturnType<typeof useWeekData>['days']) {
  const monday = days?.[1]
  return {
    jobs: monday?.jobs.map((job) => job.name),
    crew: monday?.jobs.find((job) => job.number === '2559')?.crew.map((member) => member.name),
  }
}

describe('Persist catalogs on the device', () => {
  it('Catalogs persisted: after a first visit, "sq.queryCache" holds the job and employee catalogs and no schedules, absences or published days', async () => {
    server.use(...weekDataHandlers(freshDataset(), requests))

    const { result } = renderWithQueryProvider('2026-11-29')
    await waitFor(() => expect(result.current.week.days).toBeDefined())

    await waitFor(() => {
      const stored = readStoredCache()
      const byKey = new Map(stored?.clientState.queries.map((query) => [JSON.stringify(query.queryKey), query]))
      expect(byKey.get(JSON.stringify(['catalog', 'jobs']))?.state.data).toEqual(FRESH_JOBS)
      expect(byKey.get(JSON.stringify(['catalog', 'employees']))?.state.data).toEqual(FRESH_EMPLOYEES)
    }, PERSIST_WAIT)

    const stored = readStoredCache()
    expect(stored?.clientState.queries.map((query) => query.queryKey[0])).toEqual(['catalog', 'catalog'])
    // Published days are loaded (memory only) but never written to the device.
    expect(result.current.client.getQueryData(queryKeys.publishedDays({ from: '2026-11-29', to: '2026-12-05' }))).toBeDefined()
  })

  it('Second visit with a slow gateway: jobs and employees are displayed from the stored catalogs without waiting for the gateway, and update when the fresh catalogs arrive', async () => {
    await storeCatalogsFromPreviousVisit({ fetchedAgo: DAY })
    const gateway = heldGate()
    const responded: Endpoint[] = []
    server.use(...weekDataHandlers(freshDataset(), requests, slowGateway(gateway, responded)))

    const { result } = renderWithQueryProvider('2026-11-29')

    // The week renders while the gateway is still holding both catalog responses.
    await waitFor(() => expect(result.current.week.days).toBeDefined())
    await waitFor(() => {
      expect(countRequests(requests, 'jobs')).toBe(1)
      expect(countRequests(requests, 'employees')).toBe(1)
    })
    expect(responded).toEqual([])
    expect(result.current.week.isLoading).toBe(false)
    expect(result.current.week.error).toBeNull()
    expect(mondayView(result.current.week.days)).toEqual({
      jobs: ['Oak Plaza', 'Smith Residence'],
      crew: ['Austin Brandt', 'Maria Lopez'],
    })

    // The display updates when the fresh catalogs arrive.
    gateway.open()
    await waitFor(() =>
      expect(mondayView(result.current.week.days)).toEqual({
        jobs: ['Oak Plaza', 'Smith Residence Annex'],
        crew: ['Austin Brandt-Cole', 'Maria Lopez'],
      }),
    )
    expect(responded.sort()).toEqual(['employees', 'jobs'])
    expect(result.current.week.days?.[1]?.jobs.find((job) => job.number === '2559')?.address).toBe('14 Oak Ave')
  })

  it('Second visit with a failing gateway: the stored catalogs keep being used and no error is shown', async () => {
    await storeCatalogsFromPreviousVisit({ fetchedAgo: DAY })
    server.use(
      ...weekDataHandlers(freshDataset(), requests, {
        jobs: () => new HttpResponse(null, { status: 502 }),
        employees: () => new HttpResponse(null, { status: 502 }),
      }),
    )

    const { result } = renderWithQueryProvider('2026-11-29')
    await waitFor(() => expect(result.current.week.days).toBeDefined())
    await waitFor(() => {
      for (const key of [queryKeys.jobs(), queryKeys.employees()]) {
        const state = result.current.client.getQueryState(key)
        expect(state?.errorUpdateCount).toBeGreaterThanOrEqual(1)
        expect(state?.fetchStatus).toBe('idle')
      }
    }, RETRY_WAIT)

    expect(result.current.week.error).toBeNull()
    expect(result.current.week.isLoading).toBe(false)
    expect(mondayView(result.current.week.days)).toEqual({
      jobs: ['Oak Plaza', 'Smith Residence'],
      crew: ['Austin Brandt', 'Maria Lopez'],
    })
  })

  it('stored catalogs older than the 7-day max age are not used: the week waits for the gateway', async () => {
    await storeCatalogsFromPreviousVisit({ fetchedAgo: 8 * DAY, savedAgo: 8 * DAY })
    const gateway = heldGate()
    const responded: Endpoint[] = []
    server.use(...weekDataHandlers(freshDataset(), requests, slowGateway(gateway, responded)))

    const { result } = renderWithQueryProvider('2026-11-29')
    await waitFor(() => {
      const range = ['2026-11-29', '2026-12-05'] as const
      expect(result.current.client.getQueryState(['schedules', ...range])?.status).toBe('success')
      expect(result.current.client.getQueryState(['absences', ...range])?.status).toBe('success')
      expect(countRequests(requests, 'jobs')).toBe(1)
      expect(countRequests(requests, 'employees')).toBe(1)
    })

    expect(result.current.week.days).toBeUndefined()
    expect(result.current.week.isLoading).toBe(true)

    gateway.open()
    await waitFor(() =>
      expect(mondayView(result.current.week.days)).toEqual({
        jobs: ['Oak Plaza', 'Smith Residence Annex'],
        crew: ['Austin Brandt-Cole', 'Maria Lopez'],
      }),
    )
  })

  it('a stored catalog within the 7-day max age (saved 6 days ago) is still used', async () => {
    await storeCatalogsFromPreviousVisit({ fetchedAgo: 6 * DAY, savedAgo: 6 * DAY })
    const gateway = heldGate()
    const responded: Endpoint[] = []
    server.use(...weekDataHandlers(freshDataset(), requests, slowGateway(gateway, responded)))

    const { result } = renderWithQueryProvider('2026-11-29')
    await waitFor(() => expect(result.current.week.days).toBeDefined())

    expect(responded).toEqual([])
    expect(mondayView(result.current.week.days).jobs).toEqual(['Oak Plaza', 'Smith Residence'])
  })
})
