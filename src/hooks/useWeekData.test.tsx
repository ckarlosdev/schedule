import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { createQueryClient } from '../api/queryClient'
import { makePublishedDay } from '../test/factories'
import {
  countRequests,
  createGate,
  ENDPOINT_URLS,
  requestedRanges,
  sampleDataset,
  weekDataHandlers,
  type Gate,
  type RecordedRequest,
  type WeekDataset,
} from '../test/weekDataServer'
import { useWeekData } from './useWeekData'

/**
 * `useWeekData` with the real `createQueryClient()` (retry: 1) and inline MSW handlers.
 * Persisted catalogs (QueryProvider + localStorage) are covered in useWeekData.persist.test.tsx.
 */

const CURRENT_WEEK = '2026-11-29..2026-12-05'
const PREVIOUS_WEEK = '2026-11-22..2026-11-28'
const NEXT_WEEK = '2026-12-06..2026-12-12'

/** react-query's default delay before its single retry is 1 s; leave room for it. */
const RETRY_WAIT = { timeout: 5000 }

const server = setupServer()
let requests: RecordedRequest[]
let clients: QueryClient[]
let gates: Gate[]

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => {
  requests = []
  clients = []
  gates = []
  localStorage.clear()
})
afterEach(() => {
  for (const gate of gates) {
    gate.open()
  }
  for (const client of clients) {
    client.clear()
  }
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())

function gate(): Gate {
  const created = createGate()
  gates.push(created)
  return created
}

function renderWeekData(weekStart: string) {
  const client = createQueryClient()
  clients.push(client)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const view = renderHook(({ week }: { week: string }) => useWeekData(week), {
    initialProps: { week: weekStart },
    wrapper,
  })
  return { client, ...view }
}

function useHandlers(overrides?: Parameters<typeof weekDataHandlers>[2]) {
  server.use(...weekDataHandlers(sampleDataset(), requests, overrides))
}

describe('useWeekData', () => {
  describe('Load schedules and absences for the visible date range', () => {
    it('Viewing the week of Nov 29, 2026: requests schedules, absences and published days with from=2026-11-29 and to=2026-12-05', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())

      expect(requestedRanges(requests, 'schedules')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'absences')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'publishedDays')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'schedules').filter((range) => range === CURRENT_WEEK)).toHaveLength(1)
      expect(requestedRanges(requests, 'absences').filter((range) => range === CURRENT_WEEK)).toHaveLength(1)
      expect(requestedRanges(requests, 'publishedDays').filter((range) => range === CURRENT_WEEK)).toHaveLength(1)
    })

    it('Opening the app on a Wednesday: a mid-week date (Dec 2, 2026) requests the whole week Nov 29 - Dec 5', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-12-02')
      await waitFor(() => expect(result.current.days).toBeDefined())

      expect(requestedRanges(requests, 'schedules')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'absences')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'publishedDays')[0]).toBe(CURRENT_WEEK)
      expect(result.current.days?.map((day) => day.date)).toEqual([
        '2026-11-29',
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
      ])
    })

    it('prefetches the previous and next weeks (schedules, absences and published days) once the current week has loaded', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => {
        expect(requestedRanges(requests, 'schedules')).toEqual(
          expect.arrayContaining([PREVIOUS_WEEK, NEXT_WEEK]),
        )
        expect(requestedRanges(requests, 'absences')).toEqual(expect.arrayContaining([PREVIOUS_WEEK, NEXT_WEEK]))
        expect(requestedRanges(requests, 'publishedDays')).toEqual(expect.arrayContaining([PREVIOUS_WEEK, NEXT_WEEK]))
      })

      expect([...requestedRanges(requests, 'schedules')].sort()).toEqual([PREVIOUS_WEEK, CURRENT_WEEK, NEXT_WEEK].sort())
      expect([...requestedRanges(requests, 'absences')].sort()).toEqual([PREVIOUS_WEEK, CURRENT_WEEK, NEXT_WEEK].sort())
      expect([...requestedRanges(requests, 'publishedDays')].sort()).toEqual(
        [PREVIOUS_WEEK, CURRENT_WEEK, NEXT_WEEK].sort(),
      )
      expect(requestedRanges(requests, 'schedules')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'absences')[0]).toBe(CURRENT_WEEK)
      expect(requestedRanges(requests, 'publishedDays')[0]).toBe(CURRENT_WEEK)
    })

    it('does not prefetch neighbouring weeks before the current week has loaded', async () => {
      const held = gate()
      useHandlers({
        schedules: async ({ request }) => {
          await held.promise
          const url = new URL(request.url)
          return HttpResponse.json(
            sampleDataset().schedules.filter(
              (schedule) =>
                schedule.date >= (url.searchParams.get('from') ?? '') && schedule.date <= (url.searchParams.get('to') ?? ''),
            ),
          )
        },
      })

      const { client, result } = renderWeekData('2026-11-29')
      await waitFor(() => {
        expect(client.getQueryState(['absences', '2026-11-29', '2026-12-05'])?.status).toBe('success')
        expect(client.getQueryState(['publishedDays', '2026-11-29', '2026-12-05'])?.status).toBe('success')
        expect(client.getQueryState(['catalog', 'jobs'])?.status).toBe('success')
        expect(client.getQueryState(['catalog', 'employees'])?.status).toBe('success')
      })

      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(true)
      expect(requestedRanges(requests, 'schedules')).toEqual([CURRENT_WEEK])
      expect(requestedRanges(requests, 'absences')).toEqual([CURRENT_WEEK])
      expect(requestedRanges(requests, 'publishedDays')).toEqual([CURRENT_WEEK])

      held.open()
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => expect(requestedRanges(requests, 'schedules')).toContain(NEXT_WEEK))
    })

    it('Returning to a week already loaded: shows the previously loaded data immediately and refreshes it in the background', async () => {
      useHandlers()
      // Shift Date.now() forward on demand so the 60 s range staleTime can elapse without waiting.
      const realNow = Date.now.bind(Date)
      let offsetMs = 0
      vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offsetMs)

      const { result, rerender } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => expect(requestedRanges(requests, 'schedules')).toContain(NEXT_WEEK))

      rerender({ week: '2026-12-06' })
      await waitFor(() => expect(result.current.days?.[0]?.date).toBe('2026-12-06'))

      offsetMs = 2 * 60 * 1000
      const currentWeekRequestsBefore = requestedRanges(requests, 'schedules').filter((range) => range === CURRENT_WEEK)
        .length

      rerender({ week: '2026-11-29' })

      // Immediately, before any network round trip: the cached week is shown, not a loading state.
      expect(result.current.isLoading).toBe(false)
      expect(result.current.error).toBeNull()
      expect(result.current.days?.[0]?.date).toBe('2026-11-29')
      expect(result.current.days?.[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])

      // And the stale week is refreshed in the background.
      await waitFor(() =>
        expect(requestedRanges(requests, 'schedules').filter((range) => range === CURRENT_WEEK).length).toBe(
          currentWeekRequestsBefore + 1,
        ),
      )
      await waitFor(() =>
        expect(requestedRanges(requests, 'absences').filter((range) => range === CURRENT_WEEK).length).toBe(2),
      )
      expect(result.current.days?.[0]?.date).toBe('2026-11-29')
    })

    it('a prefetched next week is shown at once, without a loading state', async () => {
      useHandlers()

      const { client, result, rerender } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => {
        expect(client.getQueryState(['schedules', '2026-12-06', '2026-12-12'])?.status).toBe('success')
        expect(client.getQueryState(['absences', '2026-12-06', '2026-12-12'])?.status).toBe('success')
        expect(client.getQueryState(['publishedDays', '2026-12-06', '2026-12-12'])?.status).toBe('success')
      })
      const requestCount = requests.length

      rerender({ week: '2026-12-06' })

      expect(result.current.isLoading).toBe(false)
      expect(result.current.days?.[0]?.date).toBe('2026-12-06')
      expect(result.current.days?.[1]?.jobs.map((job) => job.id)).toEqual([4])
      expect(result.current.days?.[2]?.absences.map((absence) => absence.id)).toEqual([2])
      expect(requests.slice(requestCount).filter((request) => request.from === '2026-12-06')).toEqual([])
    })

    it('a week that is not cached yet reports loading, with no data from the previous week', async () => {
      const held = gate()
      useHandlers()

      const { result, rerender } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())

      server.use(
        http.get(ENDPOINT_URLS.schedules, async () => {
          await held.promise
          return HttpResponse.json([])
        }),
      )
      rerender({ week: '2027-01-03' })

      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(true)
      expect(result.current.error).toBeNull()

      held.open()
      await waitFor(() => expect(result.current.days?.[0]?.date).toBe('2027-01-03'))
      expect(result.current.isLoading).toBe(false)
    })

    it('only ever sends GET requests (the app is read-only)', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => expect(requestedRanges(requests, 'absences')).toContain(NEXT_WEEK))
      await waitFor(() => expect(requestedRanges(requests, 'publishedDays')).toContain(NEXT_WEEK))

      expect(requests.length).toBeGreaterThan(0)
      expect(countRequests(requests, 'publishedDays')).toBeGreaterThan(0)
      expect(requests.every((request) => request.method === 'GET')).toBe(true)
    })
  })

  describe('Load job and employee catalogs', () => {
    it('Catalogs loaded on startup: requests the job catalog and the employee catalog once each', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      await waitFor(() => expect(requestedRanges(requests, 'absences')).toContain(NEXT_WEEK))

      expect(countRequests(requests, 'jobs')).toBe(1)
      expect(countRequests(requests, 'employees')).toBe(1)
    })

    it('does not request the catalogs again when moving to another week', async () => {
      useHandlers()

      const { result, rerender } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      rerender({ week: '2027-01-03' })
      await waitFor(() => expect(result.current.days?.[0]?.date).toBe('2027-01-03'))

      expect(countRequests(requests, 'jobs')).toBe(1)
      expect(countRequests(requests, 'employees')).toBe(1)
    })
  })

  describe('joined days', () => {
    it('starts loading with no days, then returns the seven joined days of the week', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')

      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(true)
      expect(result.current.error).toBeNull()

      await waitFor(() => expect(result.current.days).toBeDefined())
      const days = result.current.days ?? []

      expect(result.current.isLoading).toBe(false)
      expect(result.current.error).toBeNull()
      expect(days).toHaveLength(7)
      expect(days[0]).toEqual({ date: '2026-11-29', isPublished: true, jobs: [], absences: [] })

      const monday = days[1]
      expect(monday?.jobs.map((job) => [job.startTime, job.number, job.name])).toEqual([
        ['07:00:00', '2402', 'Oak Plaza'],
        ['08:30:00', '2559', 'Smith Residence'],
      ])
      expect(monday?.jobs[1]?.address).toBe('12 Oak Ave')
      expect(monday?.jobs[1]?.crew.map((member) => member.name)).toEqual(['Austin Brandt', 'Maria Lopez'])

      const wednesday = days[3]
      expect(wednesday?.jobs[0]).toMatchObject({ name: 'Unknown job', number: '#999', isUnknownJob: true })
      expect(wednesday?.jobs[0]?.crew.map((member) => member.name)).toEqual(['Employee #77'])

      expect(days[4]?.absences).toEqual([
        { id: 1, employeeId: 33, employeeName: 'Austin Brandt', type: 'Off', comment: 'Doctor' },
      ])
    })

    it('a week with no records gives seven empty days (not an error)', async () => {
      useHandlers()

      const { result } = renderWeekData('2027-02-07')
      await waitFor(() => expect(result.current.days).toBeDefined())

      expect(result.current.error).toBeNull()
      expect(result.current.days?.every((day) => day.jobs.length === 0 && day.absences.length === 0)).toBe(true)
    })
  })

  describe('Show loading and error states', () => {
    it('Backend unreachable: a failing schedules request gives an error, not empty days', async () => {
      useHandlers({ schedules: () => new HttpResponse(null, { status: 500 }) })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      expect(result.current.error).toBeInstanceOf(ApiError)
      expect(result.current.error).toMatchObject({ status: 500 })
      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(false)
      // retry: 1 -> the initial request plus one retry.
      expect(requestedRanges(requests, 'schedules')).toEqual([CURRENT_WEEK, CURRENT_WEEK])
    })

    it('Backend unreachable: a network failure on absences gives an error, not empty days', async () => {
      useHandlers({ absences: () => HttpResponse.error() })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      expect(result.current.error).toBeInstanceOf(Error)
      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(false)
    })

    it('Backend unreachable: a failing catalog with nothing stored on the device gives an error', async () => {
      useHandlers({ employees: () => new HttpResponse(null, { status: 503 }) })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      expect(result.current.error).toMatchObject({ status: 503 })
      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(false)
    })

    it('Retry after failure: after a 500, refetch with a succeeding request returns the schedule for the visible range', async () => {
      let failing = true
      const dataset = sampleDataset()
      useHandlers({
        schedules: ({ request }) => {
          if (failing) {
            return new HttpResponse(null, { status: 500 })
          }
          const url = new URL(request.url)
          const from = url.searchParams.get('from') ?? ''
          const to = url.searchParams.get('to') ?? ''
          return HttpResponse.json(dataset.schedules.filter((item) => item.date >= from && item.date <= to))
        },
      })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)
      expect(result.current.days).toBeUndefined()

      failing = false
      act(() => result.current.refetch())

      await waitFor(() => expect(result.current.days).toBeDefined())
      expect(result.current.error).toBeNull()
      expect(result.current.isLoading).toBe(false)
      expect(result.current.days?.[0]?.date).toBe('2026-11-29')
      expect(result.current.days?.[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      expect(requestedRanges(requests, 'schedules').slice(0, 3)).toEqual([CURRENT_WEEK, CURRENT_WEEK, CURRENT_WEEK])
    })

    it('Retry after failure: refetch also recovers a failed catalog', async () => {
      let failing = true
      const dataset = sampleDataset()
      useHandlers({
        jobs: () => (failing ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(dataset.jobs)),
      })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      failing = false
      act(() => result.current.refetch())

      await waitFor(() => expect(result.current.days).toBeDefined())
      expect(result.current.error).toBeNull()
      expect(result.current.days?.[1]?.jobs.map((job) => job.name)).toEqual(['Oak Plaza', 'Smith Residence'])
    })
  })
})

/** Serves `dataset` (instead of the default sample) with optional per-endpoint overrides. */
function useDataset(dataset: WeekDataset, overrides?: Parameters<typeof weekDataHandlers>[2]) {
  server.use(...weekDataHandlers(dataset, requests, overrides))
}

/** The sample dataset with only `dates` published. */
function publishedOnly(dates: readonly string[]): WeekDataset {
  return { ...sampleDataset(), publishedDays: dates.map((date) => makePublishedDay(date)) }
}

describe('useWeekData and published days', () => {
  describe('Show schedule data only on published days', () => {
    it('Partially published week: only Monday and Tuesday are published, so Wednesday\'s job and Thursday\'s absence are not returned', async () => {
      // The sample week has jobs on Monday and Wednesday and an absence on Thursday.
      useDataset(publishedOnly(['2026-11-30', '2026-12-01']))

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      const days = result.current.days ?? []

      expect(days.map((day) => [day.date, day.isPublished])).toEqual([
        ['2026-11-29', false],
        ['2026-11-30', true],
        ['2026-12-01', true],
        ['2026-12-02', false],
        ['2026-12-03', false],
        ['2026-12-04', false],
        ['2026-12-05', false],
      ])
      expect(days[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      expect(days[3]).toEqual({ date: '2026-12-02', isPublished: false, jobs: [], absences: [] })
      expect(days[4]).toEqual({ date: '2026-12-03', isPublished: false, jobs: [], absences: [] })
      expect(result.current.error).toBeNull()
      expect(result.current.isLoading).toBe(false)
    })

    it('Fully published week: every day is published and shows its jobs and absences as before', async () => {
      useHandlers()

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      const days = result.current.days ?? []

      expect(days.every((day) => day.isPublished)).toBe(true)
      expect(days[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      expect(days[3]?.jobs.map((job) => job.id)).toEqual([5])
      expect(days[4]?.absences.map((absence) => absence.id)).toEqual([1])
    })

    it('Nothing published: an empty published-days response gives seven unpublished, empty days (not an error)', async () => {
      useDataset(publishedOnly([]))

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())

      expect(result.current.error).toBeNull()
      expect(result.current.isLoading).toBe(false)
      expect(result.current.days).toHaveLength(7)
      expect(
        result.current.days?.every((day) => !day.isPublished && day.jobs.length === 0 && day.absences.length === 0),
      ).toBe(true)
    })

    it('Day published while the week is loaded: after the background refresh, the newly published day shows its jobs', async () => {
      const dataset = publishedOnly(['2026-11-29', '2026-12-01'])
      useDataset(dataset)
      // Shift Date.now() forward on demand so the 60 s range staleTime can elapse without waiting.
      const realNow = Date.now.bind(Date)
      let offsetMs = 0
      vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offsetMs)

      const { result, rerender } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.days).toBeDefined())
      expect(result.current.days?.[1]).toMatchObject({ isPublished: false, jobs: [] })

      // The office publishes Monday; the user leaves the week and comes back after it went stale.
      dataset.publishedDays.push(makePublishedDay('2026-11-30'))
      rerender({ week: '2026-12-06' })
      await waitFor(() => expect(result.current.days?.[0]?.date).toBe('2026-12-06'))
      offsetMs = 2 * 60 * 1000
      rerender({ week: '2026-11-29' })

      await waitFor(() => expect(result.current.days?.[1]?.isPublished).toBe(true))
      expect(result.current.days?.[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      expect(result.current.error).toBeNull()
    })
  })

  describe('days waits for the published days', () => {
    it('keeps days undefined and isLoading true while only the published-days request is pending', async () => {
      const held = gate()
      const dataset = sampleDataset()
      useHandlers({
        publishedDays: async ({ request }) => {
          await held.promise
          const url = new URL(request.url)
          const from = url.searchParams.get('from') ?? ''
          const to = url.searchParams.get('to') ?? ''
          return HttpResponse.json(dataset.publishedDays.filter((day) => day.date >= from && day.date <= to))
        },
      })

      const { client, result } = renderWeekData('2026-11-29')
      await waitFor(() => {
        expect(client.getQueryState(['schedules', '2026-11-29', '2026-12-05'])?.status).toBe('success')
        expect(client.getQueryState(['absences', '2026-11-29', '2026-12-05'])?.status).toBe('success')
        expect(client.getQueryState(['catalog', 'jobs'])?.status).toBe('success')
        expect(client.getQueryState(['catalog', 'employees'])?.status).toBe('success')
      })

      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(true)
      expect(result.current.error).toBeNull()
      // Neighbouring weeks are not prefetched until the published days have loaded too.
      expect(requestedRanges(requests, 'schedules')).toEqual([CURRENT_WEEK])
      expect(requestedRanges(requests, 'publishedDays')).toEqual([CURRENT_WEEK])

      held.open()
      await waitFor(() => expect(result.current.days).toBeDefined())
      expect(result.current.isLoading).toBe(false)
      expect(result.current.days?.[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      await waitFor(() => expect(requestedRanges(requests, 'publishedDays')).toContain(NEXT_WEEK))
    })
  })

  describe('Show loading and error states', () => {
    it('Published days unavailable: schedules and absences succeed but a published-days 500 gives an error and no days', async () => {
      useHandlers({ publishedDays: () => new HttpResponse(null, { status: 500 }) })

      const { client, result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      expect(client.getQueryState(['schedules', '2026-11-29', '2026-12-05'])?.status).toBe('success')
      expect(client.getQueryState(['absences', '2026-11-29', '2026-12-05'])?.status).toBe('success')
      expect(result.current.error).toBeInstanceOf(ApiError)
      expect(result.current.error).toMatchObject({ status: 500 })
      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(false)
      // retry: 1 -> the initial request plus one retry.
      expect(requestedRanges(requests, 'publishedDays')).toEqual([CURRENT_WEEK, CURRENT_WEEK])
    })

    it('Published days unavailable: a network failure on published days gives an error and no days', async () => {
      useHandlers({ publishedDays: () => HttpResponse.error() })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)

      expect(result.current.error).toBeInstanceOf(Error)
      expect(result.current.days).toBeUndefined()
      expect(result.current.isLoading).toBe(false)
    })

    it('Retry after failure: after a published-days 500, refetch with a succeeding request returns the schedule for the visible range', async () => {
      let failing = true
      const dataset = publishedOnly(['2026-11-30', '2026-12-01'])
      useDataset(dataset, {
        publishedDays: ({ request }) => {
          if (failing) {
            return new HttpResponse(null, { status: 500 })
          }
          const url = new URL(request.url)
          const from = url.searchParams.get('from') ?? ''
          const to = url.searchParams.get('to') ?? ''
          return HttpResponse.json(dataset.publishedDays.filter((day) => day.date >= from && day.date <= to))
        },
      })

      const { result } = renderWeekData('2026-11-29')
      await waitFor(() => expect(result.current.error).not.toBeNull(), RETRY_WAIT)
      expect(result.current.days).toBeUndefined()
      const publishedRequestsBefore = countRequests(requests, 'publishedDays')

      failing = false
      act(() => result.current.refetch())

      await waitFor(() => expect(result.current.days).toBeDefined())
      expect(result.current.error).toBeNull()
      expect(result.current.isLoading).toBe(false)
      expect(requestedRanges(requests, 'publishedDays')[publishedRequestsBefore]).toBe(CURRENT_WEEK)
      expect(result.current.days?.[0]?.date).toBe('2026-11-29')
      expect(result.current.days?.map((day) => day.isPublished)).toEqual([false, true, true, false, false, false, false])
      expect(result.current.days?.[1]?.jobs.map((job) => job.number)).toEqual(['2402', '2559'])
      expect(result.current.days?.[3]?.jobs).toEqual([])
    })
  })

  it('Browsing the schedule: only GET requests are sent to the published-days endpoint', async () => {
    useHandlers()

    const { result, rerender } = renderWeekData('2026-11-29')
    await waitFor(() => expect(result.current.days).toBeDefined())
    rerender({ week: '2026-12-06' })
    await waitFor(() => expect(result.current.days?.[0]?.date).toBe('2026-12-06'))
    await waitFor(() => expect(requestedRanges(requests, 'publishedDays')).toContain('2026-12-13..2026-12-19'))

    const published = requests.filter((request) => request.endpoint === 'publishedDays')
    expect(published.length).toBeGreaterThanOrEqual(3)
    expect(published.every((request) => request.method === 'GET')).toBe(true)
  })
})
