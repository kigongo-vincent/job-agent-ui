import '@tanstack/react-query'

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      /** Opt this query into the IndexedDB-persisted cache (offline reads). */
      persist?: boolean
    }
  }
}
