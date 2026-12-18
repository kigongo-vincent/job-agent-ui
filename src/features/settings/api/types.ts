import type { AutonomySettings } from '@/features/onboarding'

export type NotificationPrefs = {
  drafts: boolean
  sent: boolean
  replies: boolean
  interviews: boolean
  dailyDigest: boolean
}

/** GET/PUT /settings (SRS F14, F19). */
export type Settings = {
  autonomy: AutonomySettings
  /** Kill switch: when true nothing is sent (FR-AUT-4). */
  paused: boolean
  /** When a timed pause ends; null = until resumed by hand. */
  pausedUntil?: string | null
  weeklyCap: number
  /** Minutes an auto-sent email is held so it can be cancelled (FR-AUT-6). */
  undoMinutes: number
  /** Companies never applied to (FR-AUT-5). */
  blocklist: string[]
  hideBlocked: boolean
  notifications: NotificationPrefs
}
