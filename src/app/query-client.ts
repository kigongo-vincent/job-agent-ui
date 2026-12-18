import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'
import { isApiError } from '@/lib/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 1000 * 60 * 60 * 24, // keep 24h so the persisted cache is useful offline
      networkMode: 'offlineFirst', // serve cached data instantly, refetch when online
      refetchOnWindowFocus: true,
      retry: (count, err) => (isApiError(err) ? err.isRetryable && count < 3 : count < 2),
    },
    mutations: {
      networkMode: 'offlineFirst',
      retry: false,
    },
  },
})

/** React Query cache → IndexedDB. Only queries opting in via meta.persist are stored. */
export const queryPersister = createAsyncStoragePersister({
  storage: {
    getItem: (k) => get<string>(k).then((v) => v ?? null),
    setItem: (k, v) => set(k, v),
    removeItem: (k) => del(k),
  },
  key: 'ja.query-cache',
  throttleTime: 1000,
})

/** Bump to invalidate every persisted cache after breaking API changes. */
// v2: the jobs list became an infinite query (pages), so caches saved before that no longer fit.
export const CACHE_BUSTER = 'v2'
