import { IconContext } from '@phosphor-icons/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { registerAuthInterceptors } from '@/features/auth'
import { ConfirmHost, Toaster } from '@/shared/ui'
import { queryClient } from './query-client'
import { createAppRouter } from './router'

const router = createAppRouter(queryClient)
registerAuthInterceptors(queryClient, () => router.navigate({ to: '/sign-in' }))

/** Icon system: Phosphor, filled weight everywhere. Size comes from className. */
const iconDefaults = { weight: 'fill' as const, size: '1em' }

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <IconContext.Provider value={iconDefaults}>
        <RouterProvider router={router} />
        <Toaster />
        <ConfirmHost />
      </IconContext.Provider>
    </QueryClientProvider>
  )
}
