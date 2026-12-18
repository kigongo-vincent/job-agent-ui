import { DotsThree, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, Menu, MenuItem, Segmented } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { confirm } from '@/shared/lib/confirm'
import { shortDate } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { useDeleteJob, useJobs } from '../api/queries'
import type { AdminJob, JobFilters } from '../api/types'
import { JobForm } from '../components/job-form'
import { EmptyRow, PageHeader, Pager, Row, SearchBox, Table, TableSkeleton } from '../components/kit'
import { CHANNEL_LABELS } from '../model/labels'

const COLUMNS = [{ label: 'Job' }, { label: 'Location' }, { label: 'Applies by' }, { label: 'Matched', className: 'text-right' }, { label: 'Applications', className: 'text-right' }, { label: 'Closes' }, { label: '' }]
const MODES: Record<AdminJob['workMode'], string> = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' }

export function JobsPage() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<JobFilters['status']>('')
  const [page, setPage] = useState(1)
  const { data, isPending } = useJobs({ q: useDebouncedValue(q.trim()), status, page })
  const remove = useDeleteJob()
  const [editing, setEditing] = useState<AdminJob | null>(null)
  const [open, setOpen] = useState(false)
  const edit = (j: AdminJob | null) => (setEditing(j), setOpen(true))

  const destroy = async (j: AdminJob) => {
    const ok = await confirm({
      title: `Remove “${j.title}”?`,
      body: j.applications ? `${j.applications} applications keep their copy of the job, but it leaves everyone’s job list.` : 'It leaves everyone’s job list.',
      confirmLabel: 'Remove job',
      danger: true,
    })
    if (ok) remove.mutate(j.id, { onSuccess: () => toast.success('Job removed'), onError: (e) => toast.error("Couldn't remove it", { body: e.message }) })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        sub={data ? `${data.total.toLocaleString()} postings` : 'Every posting people can apply to.'}
        actions={
          <Button leading={<Plus className="size-4" />} onClick={() => edit(null)}>
            Add job
          </Button>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search title, company or place" />
        <Segmented
          label="Status"
          value={status}
          onChange={(v) => (setStatus(v), setPage(1))}
          options={[
            { value: '', label: 'All' },
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
      </div>

      <Table columns={COLUMNS}>
        {isPending ? (
          <TableSkeleton cols={COLUMNS.length} />
        ) : data?.items.length === 0 ? (
          <EmptyRow cols={COLUMNS.length} title="No jobs match" body="Add one, or try another search." />
        ) : (
          data?.items.map((j) => {
            const closed = j.deadline && new Date(j.deadline) < new Date()
            return (
              <Row key={j.id} onClick={() => edit(j)}>
                <td>
                  <span className="block font-medium">{j.title}</span>
                  <span className="block text-xs text-fg-subtle">{j.companyName}</span>
                </td>
                <td className="text-fg-muted">
                  {j.location} · {MODES[j.workMode]}
                </td>
                <td className="text-fg-muted">{CHANNEL_LABELS[j.channel]}</td>
                <td className="text-right tabular-nums">{j.matches}</td>
                <td className="text-right tabular-nums">{j.applications}</td>
                <td>{j.deadline ? closed ? <Badge tone="neutral">Closed</Badge> : <span className="text-fg-muted">{shortDate(j.deadline)}</span> : <span className="text-fg-subtle">Open</span>}</td>
                <td className="w-12" onClick={(e) => e.stopPropagation()}>
                  <Menu
                    label={`${j.title} options`}
                    trigger={
                      <Button size="icon" variant="ghost" aria-label={`${j.title} options`}>
                        <DotsThree weight="bold" className="size-5" />
                      </Button>
                    }
                  >
                    <MenuItem icon={<PencilSimple />} onSelect={() => edit(j)}>
                      Edit
                    </MenuItem>
                    <MenuItem icon={<Trash />} danger onSelect={() => void destroy(j)}>
                      Remove
                    </MenuItem>
                  </Menu>
                </td>
              </Row>
            )
          })
        )}
      </Table>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}

      <JobForm job={editing} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
