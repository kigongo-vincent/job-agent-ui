/**
 * In-browser fake backend state for MSW. Persisted to localStorage so a reload
 * keeps you signed in and mid-onboarding, like the real API would.
 * Reset: localStorage.removeItem('ja.mock-db') or window.__mockReset().
 */
import type { Session } from '@/features/auth'
import type { OnboardingState } from '@/features/onboarding'
import type { Draft } from '@/features/pipeline'
import type { DocumentFile } from '@/features/profile'
import type { Workspace } from './workspace'

type Db = {
  signedIn: boolean
  session: Session
  onboarding: OnboardingState
  onboardedAt: number | null
  /** Jobs, applications, prep and settings; seeded on first use. */
  workspace?: Workspace
  /** Email/password accounts, one-time links and "sent" emails. Optional so older saved dbs still load. */
  accounts?: MockAccount[]
  tokens?: MockToken[]
  outbox?: MockEmail[]
  /** Uploaded documents (metadata only: the mock never keeps file contents). */
  documents?: MockDocument[]
  /** Per-application draft details, keyed by application id. */
  drafts?: Record<string, Draft>
  feedback?: { kind: string; message: string; page: string | null; sentAt: number }[]
}

/** `hidden`: a one-off upload kept out of the library. `deletedAt`: soft-deleted, restorable. */
export type MockDocument = DocumentFile & { hidden?: boolean; deletedAt?: number }

/** MOCK ONLY: the password is kept as typed. The real API stores a salted hash and never returns it. */
export type MockAccount = { id: string; email: string; name: string; password: string; activated: boolean }
export type MockToken = { token: string; email: string; kind: 'activate' | 'reset'; expiresAt: number; used: boolean }
export type MockEmail = { id: string; to: string; subject: string; kind: 'activate' | 'reset'; link: string; sentAt: number }

/** Signs in with the default session user, already activated, so the demo works without signing up. */
export const DEMO_ACCOUNT = { email: 'you@example.com', password: 'njia-demo-2026' }

const KEY = 'ja.mock-db'

const fresh = (): Db => ({
  signedIn: false,
  onboardedAt: null,
  session: {
    user: {
      id: 'usr_01',
      email: 'you@example.com',
      name: 'Vincent Kigongo',
      avatarUrl: null,
    },
    onboarding: { completed: false },
    grants: { gmailSend: false, gmailRead: false, calendar: false, drive: false },
  },
  onboarding: {
    step: 'cv',
    completed: [],
    profile: null,
    market: null,
    searchProfile: null,
    autonomy: null,
  },
})

let db: Db = (() => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Db) : fresh()
  } catch {
    return fresh()
  }
})()

/** A brand-new user's onboarding: nothing done yet. */
export const freshOnboarding = () => fresh().onboarding

export const read = () => db
export const write = (fn: (d: Db) => void) => {
  fn(db)
  localStorage.setItem(KEY, JSON.stringify(db))
  return db
}
export const reset = () => {
  db = fresh()
  localStorage.removeItem(KEY)
}

declare global {
  interface Window {
    __mockReset?: () => void
  }
}
window.__mockReset = () => {
  reset()
  location.reload()
}
