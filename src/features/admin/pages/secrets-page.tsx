import { Key, Plus } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, Field, FieldAction, Input, Skeleton } from '@/shared/ui'
import { confirm } from '@/shared/lib/confirm'
import { relativeTime } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { useForgetSecret, useSaveSecret, useSecrets } from '../api/queries'
import type { SecretState } from '../api/types'
import { PageHeader, Panel } from '../components/kit'

const NAME = /^[A-Z][A-Z0-9_]{1,63}$/

const SOURCE = {
  app: { tone: 'success', label: 'Saved here' },
  env: { tone: 'info', label: 'From .env' },
  '': { tone: 'neutral', label: 'Not set' },
} as const

export function SecretsPage() {
  const { data, isPending } = useSecrets()

  return (
    <div className="space-y-6">
      <PageHeader title="Secrets" sub="Keys the app uses. A value saved here replaces the server's .env; values are encrypted and never shown again." />
      {isPending || !data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <>
          <Panel title="In use">
            <ul className="space-y-1">
              {data.map((s) => (
                <SecretRow key={s.name} secret={s} />
              ))}
            </ul>
          </Panel>
          <AddSecret taken={data.map((s) => s.name)} />
        </>
      )}
    </div>
  )
}

function SecretRow({ secret }: { secret: SecretState }) {
  const save = useSaveSecret()
  const forget = useForgetSecret()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const source = SOURCE[secret.source]

  const submit = () =>
    save.mutate(
      { name: secret.name, value },
      {
        onSuccess: () => {
          setEditing(false)
          setValue('')
          toast.success(`${secret.label} saved`)
        },
        onError: (e) => toast.error("Couldn't save that", { body: e.message }),
      },
    )

  const remove = async () => {
    const ok = await confirm({
      title: `Remove ${secret.name}?`,
      body: secret.custom ? 'The app forgets this value.' : 'The value saved here is removed. If the server .env sets it, that value applies again.',
      confirmLabel: 'Remove',
      danger: true,
    })
    if (ok) forget.mutate(secret.name, { onSuccess: () => toast.success(`${secret.name} removed`), onError: (e) => toast.error("Couldn't remove that", { body: e.message }) })
  }

  return (
    <li className="rounded-lg px-3 py-3 hover:bg-surface-2">
      <div className="flex flex-wrap items-center gap-3">
        <Key className="size-5 shrink-0 text-fg-subtle" />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-fg">{secret.label}</p>
          <p className="truncate font-mono text-xs text-fg-muted">
            {secret.name}
            {secret.detail && <span className="font-sans"> · {secret.detail}</span>}
          </p>
        </div>
        <span className="text-sm text-fg-muted tabular-nums">{secret.hint}</span>
        <Badge tone={source.tone} dot>
          {source.label}
        </Badge>
        {secret.updatedAt && <span className="hidden text-xs text-fg-subtle md:inline">{relativeTime(secret.updatedAt)}</span>}
        <Button size="sm" variant="secondary" onClick={() => setEditing((e) => !e)}>
          {secret.source ? 'Replace' : 'Set'}
        </Button>
        {secret.source === 'app' && (
          <Button size="sm" variant="ghost" loading={forget.isPending} onClick={remove}>
            Remove
          </Button>
        )}
      </div>
      {editing && (
        <form
          className="mt-3 flex flex-col gap-2 pl-8 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (value.trim()) submit()
          }}
        >
          <Input autoFocus type="password" autoComplete="new-password" data-1p-ignore aria-label={`New value for ${secret.name}`} placeholder="Paste the new value" value={value} onChange={(e) => setValue(e.target.value)} className="sm:flex-1" />
          <Button type="submit" loading={save.isPending} disabled={!value.trim()}>
            Save
          </Button>
        </form>
      )}
    </li>
  )
}

function AddSecret({ taken }: { taken: string[] }) {
  const save = useSaveSecret()
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const upper = name.trim().toUpperCase()
  const nameError = upper && !NAME.test(upper) ? 'Capital letters, digits and underscores, starting with a letter.' : taken.includes(upper) ? 'That one is listed above.' : undefined

  return (
    <Panel title="Add a secret" sub="For integrations you wire up later. App code reads it by name.">
      <form
        className="grid gap-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-start"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            { name: upper, value },
            {
              onSuccess: () => {
                toast.success(`${upper} saved`)
                setName('')
                setValue('')
              },
              onError: (err) => toast.error("Couldn't save that", { body: err.message }),
            },
          )
        }}
      >
        <Field label="Name" error={nameError}>
          <Input value={name} name="secret-name" autoComplete="off" spellCheck={false} data-1p-ignore placeholder="SLACK_WEBHOOK_URL" onChange={(e) => setName(e.target.value.toUpperCase())} className="font-mono" />
        </Field>
        <Field label="Value">
          <Input type="password" autoComplete="new-password" data-1p-ignore value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        <FieldAction>
          <Button type="submit" leading={<Plus />} loading={save.isPending} disabled={!upper || !!nameError || !value.trim()}>
            Add
          </Button>
        </FieldAction>
      </form>
    </Panel>
  )
}
