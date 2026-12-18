import { ArrowCounterClockwise, CheckCircle, EnvelopeSimple, Key, Prohibit, ShieldCheck, ShieldSlash, Trash } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Avatar, Badge, Button, Chip, Drawer, Skeleton } from '@/shared/ui'
import { confirm } from '@/shared/lib/confirm'
import { dateTime, relativeTime } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { useDeleteUser, useSendAccountEmail, useUpdateUser, useUser } from '../api/queries'
import type { AdminUserDetail, UserChange } from '../api/types'
import { StatusBadge } from './kit'
import { count, STAGE_LABELS, STAGE_TONES } from '../model/labels'

/** Everything about one account, with the actions an admin can take on it. */
export function UserDrawer({ id, selfId, onClose }: { id: string | null; selfId: string; onClose: () => void }) {
  const { data: user, isPending } = useUser(id)
  const update = useUpdateUser()
  const remove = useDeleteUser()
  const email = useSendAccountEmail()
  const self = id === selfId

  const change = (c: UserChange, done: string) =>
    update.mutate({ id: id!, ...c }, { onSuccess: () => toast.success(done), onError: (e) => toast.error("Couldn't save that", { body: e.message }) })

  const suspend = async (u: AdminUserDetail) => {
    if (u.status === 'suspended') return change({ suspended: false }, `${u.name} can sign in again`)
    const ok = await confirm({ title: `Suspend ${u.name}?`, body: 'They are signed out everywhere and can’t sign in until you restore the account. Their data stays.', confirmLabel: 'Suspend', danger: true })
    if (ok) change({ suspended: true }, `${u.name} is suspended`)
  }
  const destroy = async (u: AdminUserDetail) => {
    const ok = await confirm({ title: `Delete ${u.name}’s account?`, body: 'Their profile, applications and documents are deleted for good. This can’t be undone.', confirmLabel: 'Delete account', danger: true })
    if (ok) remove.mutate(u.id, { onSuccess: () => (toast.success('Account deleted'), onClose()), onError: (e) => toast.error("Couldn't delete it", { body: e.message }) })
  }
  const send = (kind: 'activation' | 'reset') =>
    email.mutate({ id: id!, kind }, { onSuccess: (r) => toast.success(kind === 'reset' ? 'Password reset link sent' : 'Activation link sent', { body: r.email }), onError: (e) => toast.error("Couldn't send it", { body: e.message }) })

  return (
    <Drawer
      open={!!id}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={user?.name ?? 'Account'}
      description={user?.email}
      media={user ? <Avatar name={user.name} src={user.avatarUrl} className="size-11" /> : undefined}
      footer={
        user && (
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="danger" leading={<Trash className="size-4" />} disabled={self} onClick={() => void destroy(user)} loading={remove.isPending}>
              Delete
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={self} leading={user.role === 'admin' ? <ShieldSlash className="size-4" /> : <ShieldCheck className="size-4" />} onClick={() => change({ role: user.role === 'admin' ? 'user' : 'admin' }, user.role === 'admin' ? 'Admin access removed' : `${user.name} is now an admin`)}>
                {user.role === 'admin' ? 'Remove admin' : 'Make admin'}
              </Button>
              <Button variant={user.status === 'suspended' ? 'primary' : 'secondary'} disabled={self} leading={user.status === 'suspended' ? <ArrowCounterClockwise className="size-4" /> : <Prohibit className="size-4" />} onClick={() => void suspend(user)} loading={update.isPending}>
                {user.status === 'suspended' ? 'Restore' : 'Suspend'}
              </Button>
            </div>
          </div>
        )
      }
    >
      {isPending || !user ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={user.status} />
            {user.role === 'admin' && <Badge tone="primary">Admin</Badge>}
            <Badge>{user.provider === 'google' ? 'Google sign-in' : 'Email and password'}</Badge>
            {!user.onboarded && <Badge tone="warning">Onboarding not finished</Badge>}
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Joined" value={relativeTime(user.createdAt)} title={dateTime(user.createdAt)} />
            <Fact label="Last seen" value={user.lastSeenAt ? relativeTime(user.lastSeenAt) : 'Never'} />
            <Fact label="Applications" value={count(user.applications)} />
            <Fact label="Documents" value={count(user.documents)} />
          </dl>

          <Section title="Profile">
            <dl className="space-y-2 text-sm">
              <Line label="Headline" value={user.headline || '—'} />
              <Line label="Location" value={user.location || '—'} />
              <Line label="Looking for" value={user.roles.join(', ') || '—'} />
              <Line label="Agent mode" value={user.autonomy || '—'} />
            </dl>
            {user.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {user.skills.map((s) => (
                  <Chip key={s}>{s}</Chip>
                ))}
              </div>
            )}
          </Section>

          <Section title="Google">
            <ul className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ['gmailSend', 'Send from Gmail'],
                  ['gmailRead', 'Read replies'],
                  ['calendar', 'Calendar'],
                ] as const
              ).map(([k, label]) => (
                <li key={k} className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm text-fg">
                  <CheckCircle className={user.grants[k] ? 'size-4 text-success-fg' : 'size-4 text-fg-subtle'} />
                  {label}
                  <span className="ml-auto text-xs text-fg-subtle">{user.grants[k] ? 'On' : 'Off'}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Applications">
            {Object.keys(user.stages).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(user.stages).map(([stage, n]) => (
                  <Badge key={stage} tone={STAGE_TONES[stage] ?? 'neutral'}>
                    {STAGE_LABELS[stage] ?? stage} · {n}
                  </Badge>
                ))}
              </div>
            )}
            {user.recentApplications.length === 0 ? (
              <p className="text-sm text-fg-subtle">No applications yet.</p>
            ) : (
              <ul className="space-y-1">
                {user.recentApplications.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 rounded-md bg-surface-2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{a.title}</span>
                      <span className="block truncate text-xs text-fg-subtle">{a.company}</span>
                    </span>
                    <Badge tone={STAGE_TONES[a.stage] ?? 'neutral'}>{STAGE_LABELS[a.stage] ?? a.stage}</Badge>
                    <span className="w-20 text-right text-xs text-fg-subtle">{relativeTime(a.updatedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Account emails">
            <div className="flex flex-wrap gap-2">
              {user.status === 'pending' ? (
                <>
                  <Button size="sm" variant="secondary" leading={<EnvelopeSimple className="size-4" />} onClick={() => send('activation')} loading={email.isPending && email.variables?.kind === 'activation'}>
                    Resend activation link
                  </Button>
                  <Button size="sm" variant="secondary" leading={<CheckCircle className="size-4" />} onClick={() => change({ activated: true }, 'Account activated')}>
                    Activate now
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="secondary" leading={<Key className="size-4" />} disabled={user.provider === 'google' && user.status !== 'active'} onClick={() => send('reset')} loading={email.isPending && email.variables?.kind === 'reset'}>
                  Send password reset link
                </Button>
              )}
            </div>
          </Section>
        </div>
      )}
    </Drawer>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {children}
    </section>
  )
}

function Fact({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="rounded-md bg-surface-2 px-3 py-2.5" title={title}>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-fg-subtle">{label}</dt>
      <dd className="min-w-0 text-fg">{value}</dd>
    </div>
  )
}
