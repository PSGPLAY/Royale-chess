/**
 * Versioned Persistent Cache Manager (IndexedDB + in-memory fallback)
 *
 * Uses IndexedDB for structured, non-sensitive application data:
 * - Match history
 * - Friends list
 * - Shop catalog / theme metadata
 * - Leaderboard
 *
 * Implements stale-while-revalidate (SWR), expiration (TTL),
 * schema versioning, and safe corruption recovery.
 * NEVER store auth tokens, passwords, or private credentials here.
 */

const DB_NAME = 'royal_chess_cache'
const STORE_NAME = 'entries'
const DB_VERSION = 1
const SCHEMA_VERSION = 1

export interface CacheEntry<T> {
  key: string
  version: number
  data: T
  updatedAt: number
  ttlMs: number
}

const memoryCache = new Map<string, CacheEntry<unknown>>()
let dbPromise: Promise<IDBDatabase | null> | null = null

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })

  return dbPromise
}

function isValidEntry<T>(entry: unknown): entry is CacheEntry<T> {
  if (!entry || typeof entry !== 'object') return false
  const e = entry as Partial<CacheEntry<T>>
  return (
    typeof e.key === 'string' &&
    e.version === SCHEMA_VERSION &&
    typeof e.updatedAt === 'number' &&
    typeof e.ttlMs === 'number' &&
    'data' in e
  )
}

export function isCacheStale(entry: CacheEntry<unknown>): boolean {
  return Date.now() - entry.updatedAt > entry.ttlMs
}

export async function readCached<T>(key: string): Promise<CacheEntry<T> | null> {
  const inMemory = memoryCache.get(key)
  if (isValidEntry<T>(inMemory)) {
    return inMemory
  }

  const db = await openCacheDb()
  if (!db) return null

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(key)
      req.onsuccess = () => {
        const raw = req.result
        if (isValidEntry<T>(raw)) {
          memoryCache.set(key, raw)
          resolve(raw)
        } else {
          // Discard corrupted or outdated schema entries safely
          if (raw) void removeCached(key)
          resolve(null)
        }
      }
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function writeCached<T>(
  key: string,
  data: T,
  ttlMs: number = 5 * 60 * 1000
): Promise<CacheEntry<T>> {
  const entry: CacheEntry<T> = {
    key,
    version: SCHEMA_VERSION,
    data,
    updatedAt: Date.now(),
    ttlMs,
  }
  memoryCache.set(key, entry)

  const db = await openCacheDb()
  if (!db) return entry

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(entry)
      tx.oncomplete = () => resolve(entry)
      tx.onerror = () => resolve(entry)
    } catch {
      resolve(entry)
    }
  })
}

export async function removeCached(key: string): Promise<void> {
  memoryCache.delete(key)
  const db = await openCacheDb()
  if (!db) return

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearAllCaches(): Promise<void> {
  memoryCache.clear()
  const db = await openCacheDb()
  if (!db) return

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

/**
 * Stale-While-Revalidate helper:
 * 1. Immediately invokes `onData(cached.data, true)` when valid cache exists.
 * 2. Fetches fresh data in the background, updates IndexedDB, and calls `onData(fresh, false)`.
 * 3. If the network request fails, preserves the last valid cache without throwing.
 */
export async function swrFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: {
    ttlMs?: number
    onData: (data: T, fromCache: boolean) => void
    onError?: (err: unknown, hasCache: boolean) => void
  }
): Promise<void> {
  const ttlMs = options.ttlMs ?? 5 * 60 * 1000
  const cached = await readCached<T>(key)

  if (cached) {
    options.onData(cached.data, true)
  }

  try {
    const fresh = await fetcher()
    await writeCached(key, fresh, ttlMs)
    options.onData(fresh, false)
  } catch (err) {
    options.onError?.(err, Boolean(cached))
  }
}
