import { http, HttpResponse } from 'msw'
import { DEMO_ACCOUNT, freshOnboarding, read, write, type MockAccount, type MockToken } from '../db'
import { api, latency, unauthorized } from '../utils'

const HOUR = 60 * 60_000
const fail = (status: number, code: string, message: string, fields?: Record<string, string>) => HttpResponse.json({ error: { code, message, fields } }, { status })
const norm = (email: unknown) =>
  String(email ?? '')
    .trim()
    .toLowerCase()

type AuthDb = ReturnType<typeof read>

/** Older saved dbs have no accounts yet: seed the demo account the first time auth needs them. */
function ensure(d: AuthDb) {
  d.accounts ??= [{ id: 'usr_01', email: DEMO_ACCOUNT.email, name: d.session.user.name, password: DEMO_ACCOUNT.password, activated: true }]
  d.tokens ??= []
  d.outbox ??= []
  return d as AuthDb & Required<Pick<AuthDb, 'accounts' | 'tokens' | 'outbox'>>
}

/** "Send" an email: in mock mode it lands in the outbox, which the check-email page shows. */
function sendLink(d: AuthDb, email: string, kind: MockToken['kind']) {
  const a = ensure(d)
  // A new link replaces any earlier unused one of the same kind.
  for (const t of a.tokens) if (t.email === email && t.kind === kind) t.used = true
  const token = crypto.randomUUID().replaceAll('-', '')
  a.tokens.push({ token, email, kind, expiresAt: Date.now() + (kind === 'activate' ? 24 : 1) * HOUR, used: false })
  const path = kind === 'activate' ? '/activate' : '/reset-password'
  a.outbox.unshift({
    id: crypto.randomUUID(),
    to: email,
    kind,
    subject: kind === 'activate' ? 'Activate your Njia account' : 'Reset your Njia password',
    link: `${location.origin}${path}?token=${token}`,
    sentAt: Date.now(),
  })
  a.outbox = a.outbox.slice(0, 20)
}

/** Point the single mock session at this account. A first sign-in starts onboarding from scratch. */
function signInAs(d: AuthDb, acc: MockAccount, firstTime: boolean) {
  d.signedIn = true
  d.session.user = { id: acc.id, email: acc.email, name: acc.name, avatarUrl: null }
  if (firstTime) {
    d.session.onboarding.completed = false
    d.onboarding = freshOnboarding()
    d.onboardedAt = null
  }
}

function checkToken(d: AuthDb, token: unknown, kind: MockToken['kind']) {
  const t = ensure(d).tokens.find((x) => x.token === token && x.kind === kind)
  if (!t) return { error: fail(400, 'invalid_token', 'This link isn’t valid.') }
  if (t.used) return { error: fail(410, 'token_used', 'This link has already been used.', { email: t.email }) }
  if (t.expiresAt < Date.now()) return { error: fail(410, 'token_expired', 'This link has expired.', { email: t.email }) }
  return { token: t }
}

export const authHandlers = [
  http.get(api('/auth/session'), async () => {
    await latency()
    const d = read()
    return d.signedIn ? HttpResponse.json(d.session) : unauthorized()
  }),

  http.post(api('/auth/dev-login'), async () => {
    await latency()
    const d = write((d) => {
      d.signedIn = true
    })
    return HttpResponse.json(d.session)
  }),

  http.post(api('/auth/register'), async ({ request }) => {
    await latency()
    const body = (await request.json()) as { name?: string; email?: string; password?: string }
    const email = norm(body.email)
    const existing = ensure(read()).accounts.find((a) => a.email === email)
    if (existing?.activated) return fail(409, 'email_taken', 'An account with this email already exists.', { email: 'An account with this email already exists.' })
    write((d) => {
      const a = ensure(d)
      if (existing) Object.assign(existing, { name: body.name?.trim() ?? existing.name, password: body.password ?? '' })
      else a.accounts.push({ id: `usr_${crypto.randomUUID().slice(0, 8)}`, email, name: body.name?.trim() ?? '', password: body.password ?? '', activated: false })
      sendLink(d, email, 'activate')
    })
    return HttpResponse.json({ email }, { status: 201 })
  }),

  http.post(api('/auth/login'), async ({ request }) => {
    await latency()
    const body = (await request.json()) as { email?: string; password?: string }
    const acc = ensure(read()).accounts.find((a) => a.email === norm(body.email))
    // Same answer for an unknown email and a wrong password, so the form can't be used to find accounts.
    if (!acc || acc.password !== body.password) return fail(401, 'invalid_credentials', 'That email and password don’t match.')
    if (!acc.activated) return fail(403, 'not_activated', 'Activate your account first.', { email: acc.email })
    const d = write((d) => signInAs(d, acc, false))
    return HttpResponse.json(d.session)
  }),

  http.post(api('/auth/activate'), async ({ request }) => {
    await latency()
    const { token } = (await request.json()) as { token?: string }
    const d = read()
    const r = checkToken(d, token, 'activate')
    if (r.error) return r.error
    const after = write((d) => {
      const acc = ensure(d).accounts.find((a) => a.email === r.token.email)
      if (!acc) return
      r.token.used = true
      acc.activated = true
      signInAs(d, acc, true)
    })
    return HttpResponse.json(after.session)
  }),

  http.post(api('/auth/resend-activation'), async ({ request }) => {
    await latency()
    const email = norm(((await request.json()) as { email?: string }).email)
    write((d) => {
      const acc = ensure(d).accounts.find((a) => a.email === email)
      if (acc && !acc.activated) sendLink(d, email, 'activate')
    })
    return new HttpResponse(null, { status: 202 }) // never says whether the account exists
  }),

  http.post(api('/auth/forgot-password'), async ({ request }) => {
    await latency()
    const email = norm(((await request.json()) as { email?: string }).email)
    write((d) => {
      if (ensure(d).accounts.some((a) => a.email === email)) sendLink(d, email, 'reset')
    })
    return new HttpResponse(null, { status: 202 })
  }),

  http.post(api('/auth/reset-password'), async ({ request }) => {
    await latency()
    const { token, password } = (await request.json()) as { token?: string; password?: string }
    const d = read()
    const r = checkToken(d, token, 'reset')
    if (r.error) return r.error
    write((d) => {
      const acc = ensure(d).accounts.find((a) => a.email === r.token.email)
      if (!acc) return
      r.token.used = true
      acc.password = password ?? ''
      acc.activated = true // proving you own the inbox also activates the account
    })
    return new HttpResponse(null, { status: 204 })
  }),

  /** MOCK ONLY: the emails "sent" to an address, newest first. The real API has no such endpoint. */
  http.get(api('/dev/mailbox'), async ({ request }) => {
    await latency()
    const email = norm(new URL(request.url).searchParams.get('email'))
    return HttpResponse.json(ensure(read()).outbox.filter((m) => m.to === email))
  }),

  http.post(api('/auth/logout'), async () => {
    await latency()
    write((d) => {
      d.signedIn = false
    })
    return new HttpResponse(null, { status: 204 })
  }),
]
