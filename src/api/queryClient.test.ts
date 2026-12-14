import type { PersistedClient } from '@tanstack/react-query-persist-client'
import { waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readConfig } from '../config'
import {
  createCatalogPersister,
  MOCK_QUERY_CACHE_STORAGE_KEY,
  QUERY_CACHE_STORAGE_KEY,
  queryCacheStorageKey,
} from './queryClient'

/**
 * Task 3.2 / design.md Decision 12: in mock mode the persisted catalogs use a separate localStorage
 * key, so fixture names never leak into a session against the real backend on the same origin.
 */

const PERSIST_WAIT = { timeout: 5000 }

function persistedClient(): PersistedClient {
  return { timestamp: Date.now(), buster: '', clientState: { mutations: [], queries: [] } }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.doUnmock('../config')
  vi.resetModules()
  localStorage.clear()
})

describe('Catalog persistence key by mode', () => {
  it('uses a mock-mode key that differs from the normal key', () => {
    expect(MOCK_QUERY_CACHE_STORAGE_KEY).not.toBe(QUERY_CACHE_STORAGE_KEY)
    expect(queryCacheStorageKey(true)).toBe(MOCK_QUERY_CACHE_STORAGE_KEY)
    expect(queryCacheStorageKey(false)).toBe(QUERY_CACHE_STORAGE_KEY)
  })

  it('defaults to the normal key when mock mode is off (the test environment)', () => {
    expect(queryCacheStorageKey()).toBe(QUERY_CACHE_STORAGE_KEY)
  })

  it('writes the catalogs under the normal key when mock mode is off', async () => {
    await createCatalogPersister().persistClient(persistedClient())

    await waitFor(() => expect(localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).not.toBeNull(), PERSIST_WAIT)
    expect(localStorage.getItem(MOCK_QUERY_CACHE_STORAGE_KEY)).toBeNull()
  })

  it('writes the catalogs under the mock key, never the normal one, when VITE_USE_MOCKS=true', async () => {
    vi.resetModules()
    vi.doMock('../config', () => ({
      config: readConfig({ VITE_USE_MOCKS: 'true' }),
      readConfig,
    }))
    const mockMode = await import('./queryClient')

    expect(mockMode.queryCacheStorageKey()).toBe(MOCK_QUERY_CACHE_STORAGE_KEY)

    await mockMode.createCatalogPersister().persistClient(persistedClient())

    await waitFor(() => expect(localStorage.getItem(MOCK_QUERY_CACHE_STORAGE_KEY)).not.toBeNull(), PERSIST_WAIT)
    expect(localStorage.getItem(QUERY_CACHE_STORAGE_KEY)).toBeNull()
  })
})
