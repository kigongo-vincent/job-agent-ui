import { ArrowSquareOut, Flask, Tray } from '@phosphor-icons/react'
import { env } from '@/config/env'
import { useMockMailbox } from '../api/account'

const ago = (t: number) => {
  const s = Math.max(0, Math.round((new Date().getTime() - t) / 1000))
  return s < 60 ? 'just now' : `${Math.round(s / 60)} min ago`
}

/**
 * MOCK ONLY. No real email leaves the browser in mock mode, so this shows what
 * would have arrived, with its link. Renders nothing against the real API.
 */
export function MockInbox({ email, kind }: { email: string; kind: 'activate' | 'reset' }) {
  const box = useMockMailbox(email)
  if (!env.mockApi) return null
  const mail = box.data?.find((m) => m.kind === kind)
  return (
    <div className="rounded-xl bg-surface-1 p-4 ring-1 ring-surface-3">
      <p className="mb-3 flex items-center gap-2 text-xs font-medium tracking-wide text-fg-subtle uppercase">
        <Flask className="size-3.5" weight="regular" /> Mock inbox · dev only
      </p>
      {mail ? (
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg-muted">
            <Tray className="size-4.5" weight="regular" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="truncate text-sm font-medium text-fg">{mail.subject}</p>
            <p className="truncate text-xs text-fg-subtle">
              To {mail.to} · {ago(mail.sentAt)}
            </p>
          </div>
          {/* A full page load, exactly as clicking the link in a real email would be. */}
          <a href={mail.link} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-surface-2 px-3 text-sm text-fg hover:bg-surface-3">
            Open link <ArrowSquareOut className="size-3.5" weight="regular" />
          </a>
        </div>
      ) : (
        <p className="text-sm text-fg-muted">{box.isLoading ? 'Checking…' : 'Nothing sent to this address yet.'}</p>
      )}
    </div>
  )
}
