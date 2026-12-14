import { useSyncExternalStore } from 'react'

/**
 * A device preference kept in `localStorage` under one key (design.md Decision 9). Every reader of
 * the same store sees the same value, changes from other tabs arrive through the `storage` event,
 * and a missing or blocked `localStorage` (private mode, quota, disabled storage) falls back to
 * memory for the session. A stored value that cannot be parsed reads as `null`.
 */
export interface StoredValue<T> {
  readonly key: string
  /** The current value, or `null` when unset or invalid. Stable while the raw value is unchanged. */
  get: () => T | null
  /** Stores the value; `null` removes the key. */
  set: (value: T | null) => void
  subscribe: (onChange: () => void) => () => void
}

export interface StoredValueCodec<T> {
  /** Returns `null` for raw values of another shape. May throw (e.g. `JSON.parse`); that reads as `null`. */
  parse: (raw: string) => T | null
  serialize: (value: T) => string
}

/** Values written while `localStorage` was unavailable, by key (`null` = removed). */
const memoryFallback = new Map<string, string | null>()
const listenersByKey = new Map<string, Set<() => void>>()

function readRaw(key: string): string | null {
  if (memoryFallback.has(key)) {
    return memoryFallback.get(key) ?? null
  }
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, raw: string | null): void {
  try {
    if (raw === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, raw)
    }
    memoryFallback.delete(key)
  } catch {
    memoryFallback.set(key, raw)
  }
}

function notify(key: string): void {
  for (const listener of listenersByKey.get(key) ?? []) {
    listener()
  }
}

/** Creates the store for one key. Create it once, at module level, and share it. */
export function createStoredValue<T>(key: string, codec: StoredValueCodec<T>): StoredValue<T> {
  let cachedRaw: string | null = null
  let cachedValue: T | null = null

  function get(): T | null {
    const raw = readRaw(key)
    if (raw !== cachedRaw) {
      cachedRaw = raw
      cachedValue = decode(raw)
    }
    return cachedValue
  }

  function decode(raw: string | null): T | null {
    if (raw === null) {
      return null
    }
    try {
      return codec.parse(raw)
    } catch {
      return null
    }
  }

  function set(value: T | null): void {
    writeRaw(key, value === null ? null : codec.serialize(value))
    notify(key)
  }

  function subscribe(onChange: () => void): () => void {
    let listeners = listenersByKey.get(key)
    if (!listeners) {
      listeners = new Set()
      listenersByKey.set(key, listeners)
    }
    listeners.add(onChange)

    // Another tab changed this key, or cleared the whole storage (`key === null`).
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        onChange()
      }
    }
    window.addEventListener('storage', onStorage)

    return () => {
      listeners.delete(onChange)
      window.removeEventListener('storage', onStorage)
    }
  }

  return { key, get, set, subscribe }
}

/** Reads a stored value and re-renders when it changes (in this tab or another). */
export function useStoredValue<T>(store: StoredValue<T>): T | null {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
