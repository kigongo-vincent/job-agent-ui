import { env } from '@/config/env'

/** Register the app-shell service worker, except when MSW owns the SW scope. */
export async function registerPwa() {
  if (env.mockApi || import.meta.env.DEV) return
  const { registerSW } = await import('virtual:pwa-register')
  registerSW({ immediate: true })
}
