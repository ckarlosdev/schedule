import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import { absencesQuery, publishedDaysQuery, queryKeys, schedulesQuery } from './queries'
import { shouldDehydrateQuery } from './queryClient'
import type { PublishedDayResponse } from './types'

/**
 * Change design.md Decision 1: published days are a third ranged query, keyed
 * ['publishedDays', from, to], fresh for 60 s like schedules and absences, and memory only.
 */

const WEEK_OF_NOV_29 = { from: '2026-11-29', to: '2026-12-05' }

let client: QueryClient | undefined

afterEach(() => {
  client?.clear()
  client = undefined
})

describe('publishedDaysQuery', () => {
  it('Viewing the week of Nov 29, 2026: is keyed by the week\'s inclusive range', () => {
    expect(queryKeys.publishedDays(WEEK_OF_NOV_29)).toEqual(['publishedDays', '2026-11-29', '2026-12-05'])
    expect(publishedDaysQuery(WEEK_OF_NOV_29).queryKey).toEqual(['publishedDays', '2026-11-29', '2026-12-05'])
  })

  it('has a key of its own, distinct from the schedules and absences of the same range', () => {
    const keys = [schedulesQuery, absencesQuery, publishedDaysQuery].map((query) =>
      JSON.stringify(query(WEEK_OF_NOV_29).queryKey),
    )

    expect(new Set(keys).size).toBe(3)
  })

  it('is fresh for 60 seconds, like schedules and absences', () => {
    expect(publishedDaysQuery(WEEK_OF_NOV_29).staleTime).toBe(60 * 1000)
    expect(publishedDaysQuery(WEEK_OF_NOV_29).staleTime).toBe(schedulesQuery(WEEK_OF_NOV_29).staleTime)
  })

  it('is never persisted on the device (memory only), unlike the catalogs', () => {
    client = new QueryClient()
    const published: PublishedDayResponse[] = [
      { date: '2026-11-30', publishedAt: '2026-11-29T18:00:00', publishedBy: 'office' },
    ]
    client.setQueryData(queryKeys.publishedDays(WEEK_OF_NOV_29), published)
    client.setQueryData(queryKeys.jobs(), [])
    const cache = client.getQueryCache()

    const publishedQuery = cache.find({ queryKey: queryKeys.publishedDays(WEEK_OF_NOV_29), exact: true })
    const jobsQuery = cache.find({ queryKey: queryKeys.jobs(), exact: true })

    expect(publishedQuery?.state.status).toBe('success')
    expect(shouldDehydrateQuery(publishedQuery!)).toBe(false)
    expect(shouldDehydrateQuery(jobsQuery!)).toBe(true)
  })
})
