import type { QueryClient } from '@tanstack/react-query'
import { setUnauthorizedHandler } from '@/lib/api'
import { authKeys } from './api/keys'

/** Any 401 from any feature: mark the session gone and let the router guard redirect. */
export function registerAuthInterceptors(qc: QueryClient, onSignedOut: () => void) {
  setUnauthorizedHandler(() => {
    if (qc.getQueryData(authKeys.session()) === null) return
    qc.setQueryData(authKeys.session(), null)
    onSignedOut()
  })
}
