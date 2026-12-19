import { useCallback, useSyncExternalStore } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
const KEY = 'ja.theme'
const listeners = new Set<() => void>()

const read = (): ThemePreference => {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

const apply = (pref: ThemePreference) => {
  const root = document.documentElement
  if (pref === 'system') delete root.dataset.theme
  else root.dataset.theme = pref
  // The status bar follows the app's theme, not only the phone's.
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => {
    const dark = pref === 'system' ? m.media.includes('dark') : pref === 'dark'
    m.content = m.dataset[dark ? 'dark' : 'light'] ?? m.content
  })
}

/** Theme preference: system by default. Applied via [data-theme] (see tokens.css). */
export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => 'system' as const,
  )

  const setTheme = useCallback((pref: ThemePreference) => {
    if (pref === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, pref)
    apply(pref)
    listeners.forEach((l) => l())
  }, [])

  return { theme, setTheme }
}
