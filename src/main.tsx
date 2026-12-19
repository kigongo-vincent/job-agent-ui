import '@/shared/lib/install'
import { persistQueryClientRestore, persistQueryClientSubscribe } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/providers'
import { registerPwa } from '@/app/pwa'
import { CACHE_BUSTER, queryClient, queryPersister } from '@/app/query-client'
import { trackKeyboard } from '@/shared/lib/keyboard'
import '@/styles/index.css'

async function boot() {
  // Restore the IndexedDB cache BEFORE the router's guards run, so a reload
  // (or an offline start) renders from local data instantly.
  const persistOptions = {
    queryClient,
    persister: queryPersister,
    buster: CACHE_BUSTER,
    maxAge: 1000 * 60 * 60 * 24,
    dehydrateOptions: {
      shouldDehydrateQuery: (q: { meta?: { persist?: boolean }; state: { status: string } }) => q.meta?.persist === true && q.state.status === 'success',
    },
  }
  await persistQueryClientRestore(persistOptions).catch(() => queryPersister.removeClient())
  persistQueryClientSubscribe(persistOptions)

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  registerPwa()
  trackKeyboard()
}

boot()
