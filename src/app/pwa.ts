/** Register the app-shell service worker (production builds only). */
export async function registerPwa() {
  if (import.meta.env.DEV) return
  const { registerSW } = await import('virtual:pwa-register')
  registerSW({ immediate: true })
}
