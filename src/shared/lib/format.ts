const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

/** "3 days ago", "in 2 hours". Rounds to the largest sensible unit. */
export function relativeTime(iso: string, now = Date.now()) {
  const diff = (new Date(iso).getTime() - now) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(Math.round(diff), 'second')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86_400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 30 * 86_400) return rtf.format(Math.round(diff / 86_400), 'day')
  return rtf.format(Math.round(diff / (30 * 86_400)), 'month')
}

/** "Thu 18 Dec, 10:30" */
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

/** "18 Dec" */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })

export const percent = (n: number) => `${Math.round(n * 100)}%`
