import { useSyncExternalStore } from 'react'

const media = (query: string) => {
  const m = window.matchMedia(query)
  return {
    subscribe: (cb: () => void) => {
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    matches: () => m.matches,
  }
}

const phone = media('(width < 40rem)')
const compact = media('(width < 64rem)')

/** Phone-sized window: same breakpoint as the `max-sm:` classes. */
export const isPhone = phone.matches
/** The window shows the bottom tab bar instead of the sidebar (`lg:`). */
export const isCompact = compact.matches

export const usePhone = () => useSyncExternalStore(phone.subscribe, phone.matches)
export const useCompact = () => useSyncExternalStore(compact.subscribe, compact.matches)
