export type User = {
  id: string
  email: string
  name: string
  avatarUrl: string | null
  /** Admins land in the admin console instead of the job-seeker app. */
  role?: 'user' | 'admin'
}

export type GoogleGrants = {
  gmailSend: boolean
  gmailRead: boolean
  calendar: boolean
  drive: boolean
}

/** GET /auth/session: who is signed in, and where they are in the product. */
export type Session = {
  user: User
  onboarding: { completed: boolean }
  grants: GoogleGrants
}
