import type { Tone } from '@/shared/lib/tone'

export const STAGE_LABELS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Sent',
  responded: 'Responded',
  interview: 'Interview',
  offer: 'Offer',
  closed: 'Closed',
}

export const STAGE_TONES: Record<string, Tone> = {
  draft: 'neutral',
  submitted: 'info',
  responded: 'primary',
  interview: 'warning',
  offer: 'success',
  closed: 'neutral',
}

export const CHANNEL_LABELS: Record<string, string> = { email: 'Email', form: 'Web form', ats: 'ATS' }

export const count = (n: number) => n.toLocaleString()

/** Field errors from a 422 response, keyed by the API's field names. */
export const fieldErrors = (e: unknown): Record<string, string> => ((e as { fields?: Record<string, string> } | null)?.fields ?? {})
