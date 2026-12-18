import { GoogleLogo as GoogleIcon } from '@phosphor-icons/react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useSession } from '@/features/auth'
import { Avatar, Badge, Segmented } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { relativeTime, shortDate } from '@/shared/lib/format'
import { useUsers } from '../api/queries'
import type { UserFilters } from '../api/types'
import { EmptyRow, PageHeader, Pager, Row, SearchBox, StatusBadge, Table, TableSkeleton } from '../components/kit'
import { UserDrawer } from '../components/user-drawer'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Not activated' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'admins', label: 'Admins' },
] as const

const COLUMNS = [{ label: 'Person' }, { label: 'Status' }, { label: 'Applications', className: 'text-right' }, { label: 'Google' }, { label: 'Last seen' }, { label: 'Joined' }]

export function UsersPage() {
  const { data: session } = useSession()
  const navigate = useNavigate()
  const open = (useSearch({ strict: false }) as { user?: string }).user ?? null
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<UserFilters['status']>('')
  const [page, setPage] = useState(1)
  const filters: UserFilters = { q: useDebouncedValue(q.trim()), status, page }
  const { data, isPending } = useUsers(filters)
  const show = (user?: string) => void navigate({ to: '/admin/users', search: user ? { user } : {}, replace: true })

  return (
    <div className="space-y-6">
      <PageHeader title="Users" sub={data ? `${data.total.toLocaleString()} accounts` : 'Everyone with an account.'} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search by name or email" />
        <Segmented label="Status" value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[...STATUSES]} />
      </div>

      <Table columns={COLUMNS}>
        {isPending ? (
          <TableSkeleton cols={COLUMNS.length} />
        ) : data?.items.length === 0 ? (
          <EmptyRow cols={COLUMNS.length} title="No one matches" body="Try another name, email or status." />
        ) : (
          data?.items.map((u) => (
            <Row key={u.id} onClick={() => show(u.id)}>
              <td>
                <span className="flex items-center gap-3">
                  <Avatar name={u.name} src={u.avatarUrl} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="truncate">{u.name}</span>
                      {u.role === 'admin' && <Badge tone="primary">Admin</Badge>}
                    </span>
                    <span className="block truncate text-xs text-fg-subtle">{u.email}</span>
                  </span>
                </span>
              </td>
              <td>
                <StatusBadge status={u.status} />
              </td>
              <td className="text-right tabular-nums">{u.applications}</td>
              <td>
                {u.grants.gmailSend || u.grants.calendar ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                    <GoogleIcon weight="bold" className="size-3.5" />
                    {[u.grants.gmailSend && 'Gmail', u.grants.calendar && 'Calendar'].filter(Boolean).join(' · ')}
                  </span>
                ) : (
                  <span className="text-xs text-fg-subtle">Not connected</span>
                )}
              </td>
              <td className="text-fg-muted">{u.lastSeenAt ? relativeTime(u.lastSeenAt) : 'Never'}</td>
              <td className="text-fg-muted">{shortDate(u.createdAt)}</td>
            </Row>
          ))
        )}
      </Table>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}

      <UserDrawer id={open} selfId={session?.user.id ?? ''} onClose={() => show()} />
    </div>
  )
}
