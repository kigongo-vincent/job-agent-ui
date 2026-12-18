import { useNavigate, useSearch } from '@tanstack/react-router'

/** Search params shared by every app page: the section shown (?tab=…). */
export const tabSearch = (s: Record<string, unknown>): { tab?: string } => (typeof s.tab === 'string' ? { tab: s.tab } : {})

/**
 * The page section lives in the URL (?tab=…), so the sidebar sub-menu, the in-page
 * tabs, the back button and shared links all agree on what is shown.
 */
export function useTab<T extends string>(allowed: readonly T[], fallback: T): [T, (t: T) => void] {
  const { tab } = useSearch({ strict: false }) as { tab?: string }
  const navigate = useNavigate()
  const value = allowed.includes(tab as T) ? (tab as T) : fallback
  const set = (t: T) => void navigate({ to: '.', search: (s: Record<string, unknown>) => ({ ...s, tab: t === fallback ? undefined : t }), replace: true })
  return [value, set]
}
