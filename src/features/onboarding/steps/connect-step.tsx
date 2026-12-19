import { CalendarBlank, CheckCircle, EnvelopeOpen, LockKey, PaperPlaneTilt, FolderSimple } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { useSession, type GoogleGrants } from '@/features/auth'
import { Badge, Button, Switch } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { useConnectGoogle, useGoToStep } from '../api/mutations'
import { StepFrame } from '../components/step-frame'
import type { StepProps } from './types'

const SCOPES: {
  key: keyof GoogleGrants
  title: string
  body: string
  icon: ReactNode
  required?: boolean
}[] = [
  {
    key: 'gmailSend',
    title: 'Send applications',
    body: 'Emails go out from your address and land in your Sent folder.',
    icon: <PaperPlaneTilt />,
    required: true,
  },
  {
    key: 'gmailRead',
    title: 'Track replies',
    body: 'Only job-related replies are read, to update your pipeline. Other mail is never stored.',
    icon: <EnvelopeOpen />,
  },
  {
    key: 'calendar',
    title: 'Add interviews to Calendar',
    body: 'Interview invites become events with reminders.',
    icon: <CalendarBlank />,
  },
  {
    key: 'drive',
    title: 'Use documents from Google Drive',
    body: 'Pick your CV and certificates straight from Drive. Njia only sees files you pick.',
    icon: <FolderSimple />,
  },
]

export function ConnectStep({ onDone, onBack }: StepProps) {
  const grants = useSession().data?.grants
  const connect = useConnectGoogle()
  const skip = useGoToStep()
  const [want, setWant] = useState<Record<keyof GoogleGrants, boolean>>({
    gmailSend: true,
    gmailRead: true,
    calendar: true,
    drive: true,
  })
  const pending = SCOPES.filter((s) => want[s.key] && !grants?.[s.key]).map((s) => s.key)
  const anyGranted = !!grants && Object.values(grants).some(Boolean)

  return (
    <StepFrame
      step="connect"
      title="Connect your Gmail"
      description="Applications come from you, not a no-reply address. Choose what the agent may do; you can revoke access any time."
      aside={
        <p className="flex items-start gap-2 text-xs leading-relaxed">
          <LockKey className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
          Tokens are encrypted at rest. Your mail is never used to train models, and every email sent for you is in the audit log.
        </p>
      }
      onBack={onBack}
      error={connect.isError ? connect.error.message : skip.isError ? skip.error.message : null}
      secondary={
        pending.length > 0 ? (
          <Button type="button" variant="ghost" loading={skip.isPending} onClick={() => skip.mutate('done', { onSuccess: onDone })}>
            {anyGranted ? 'Continue without' : 'Skip for now'}
          </Button>
        ) : undefined
      }
      primary={
        pending.length > 0 ? (
          <Button
            type="button"
            loading={connect.isPending}
            onClick={() =>
              connect.mutate(pending, {
                onSuccess: (r) => !r.redirectUrl && onDone(r.state),
              })
            }
          >
            Connect Google
          </Button>
        ) : (
          <Button type="button" loading={skip.isPending} onClick={() => skip.mutate('done', { onSuccess: onDone })}>
            Continue
          </Button>
        )
      }
    >
      <div className="space-y-2">
        {SCOPES.map((s) => {
          const granted = !!grants?.[s.key]
          return (
            <div key={s.key} className="flex items-center gap-3 rounded-lg bg-surface-1 p-3.5">
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-md text-lg', granted ? 'bg-success-soft text-success-fg' : 'bg-surface-2 text-fg-muted')}>{s.icon}</span>
              <div className="flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold text-fg">
                  {s.title}
                  {s.required && !granted && <Badge tone="warning">Needed to auto-apply</Badge>}
                </p>
                <p className="text-xs text-fg-muted">{s.body}</p>
              </div>
              {granted ? (
                <span className="flex items-center gap-1 text-xs font-medium text-success-fg">
                  <CheckCircle className="size-4" /> Connected
                </span>
              ) : (
                <Switch label={s.title} checked={want[s.key]} onCheckedChange={(v) => setWant((w) => ({ ...w, [s.key]: v }))} />
              )}
            </div>
          )
        })}
      </div>
    </StepFrame>
  )
}
