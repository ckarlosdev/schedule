import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { defaultShouldDehydrateQuery, QueryClient, type Query } from '@tanstack/react-query'
import type { Persister } from '@tanstack/react-query-persist-client'
import { config } from '../config'
import { CATALOG_KEY_PREFIX } from './queries'

export { CATALOG_MAX_AGE } from './queries'

/** localStorage key that holds the persisted catalogs. */
export const QUERY_CACHE_STORAGE_KEY = 'sq.queryCache'

/**
 * localStorage key for the persisted catalogs in mock mode, so fixture names never leak into a
 * session against the real backend on the same origin (design.md Decision 12).
 */
export const MOCK_QUERY_CACHE_STORAGE_KEY = 'sq.queryCache.mock'

/** Pure: the persister key for the given mode. */
export function queryCacheStorageKey(useMocks: boolean = config.useMocks): string {
  return useMocks ? MOCK_QUERY_CACHE_STORAGE_KEY : QUERY_CACHE_STORAGE_KEY
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1 },
    },
  })
}

/**
 * Persists only successful catalog queries. Schedules, absences and published days stay in
 * memory (design.md Decision 3).
 */
export function shouldDehydrateQuery(query: Query): boolean {
  return defaultShouldDehydrateQuery(query) && query.queryKey[0] === CATALOG_KEY_PREFIX
}

/**
 * localStorage persister for the query cache (only catalogs are written, see `shouldDehydrateQuery`).
 * The key defaults to the one for the configured mode (`queryCacheStorageKey`).
 */
export function createCatalogPersister(key: string = queryCacheStorageKey()): Persister {
  return createAsyncStoragePersister({
    storage: typeof window === 'undefined' ? undefined : window.localStorage,
    key,
  })
}
