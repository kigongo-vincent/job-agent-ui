/** Inline link styled for auth copy. */
export const authLink = 'rounded-sm font-medium text-primary-ink hover:underline'

export const MIN_PASSWORD = 8

/** Rough strength, 0–4, for the meter only. The API's own rules are the ones that count. */
export function passwordScore(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0
  let s = 0
  if (pw.length >= MIN_PASSWORD) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++
  if (pw.length < MIN_PASSWORD) s = Math.min(s, 1)
  return Math.max(1, s) as 1 | 2 | 3 | 4
}

export const SCORE_LABEL = ['', 'Too weak', 'Fair', 'Good', 'Strong'] as const
