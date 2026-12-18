import { ArrowCounterClockwise, PaperPlaneTilt } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui'
import { useMoveApplication, useSendNow } from '../api/queries'
import type { Application } from '../api/types'

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), everyMs)
    return () => window.clearInterval(t)
  }, [everyMs])
  return now
}

const left = (ms: number) => {
  if (ms <= 0) return 'Sending now…'
  const s = Math.ceil(ms / 1000)
  return s < 60 ? `Sends in ${s}s` : `Sends in ${Math.ceil(s / 60)} min`
}

/** A queued email application: counts down the undo window, with Send now and Undo. */
export function SendCountdown({ app }: { app: Application & { sendsAt: string } }) {
  const now = useNow(1000)
  const sendNow = useSendNow()
  const move = useMoveApplication()
  const ms = new Date(app.sendsAt).getTime() - now
  const at = new Date(app.sendsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <div className="space-y-2 rounded-md bg-info-soft p-2.5" role="status">
      <p className="flex items-center gap-2 text-xs text-fg" title={`Goes out from your Gmail at ${at}`}>
        <PaperPlaneTilt className="size-4 shrink-0 text-info-fg" />
        <span className="font-medium tabular-nums">{left(ms)}</span>
        <span className="truncate text-fg-muted">· not sent yet</span>
      </p>
      {ms > 0 && (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            leading={<ArrowCounterClockwise />}
            onClick={() => move.mutate({ id: app.id, stage: 'draft' }, { onSuccess: () => toast('Cancelled · moved back to drafts') })}
          >
            Undo
          </Button>
          <Button
            size="sm"
            loading={sendNow.isPending}
            onClick={() => sendNow.mutate(app.id, { onSuccess: () => toast.success('Sending now from your Gmail'), onError: (e) => toast.error('Couldn’t send it', { body: e.message }) })}
          >
            Send now
          </Button>
        </div>
      )}
    </div>
  )
}
