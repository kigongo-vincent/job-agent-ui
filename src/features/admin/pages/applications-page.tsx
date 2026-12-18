import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Badge, Segmented } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { relativeTime } from '@/shared/lib/format'
import { useApplications } from '../api/queries'
import { EmptyRow, PageHeader, Pager, Row, SearchBox, Table, TableSkeleton } from '../components/kit'
import { CHANNEL_LABELS, STAGE_LABELS, STAGE_TONES } from '../model/labels'

const STAGES = [{ value: '', label: 'All' }, ...Object.entries(STAGE_LABELS).map(([value, label]) => ({ value, label }))]
const COLUMNS = [{ label: 'Job' }, { label: 'Applicant' }, { label: 'Stage' }, { label: 'Channel' }, { label: 'Updated' }]

export function ApplicationsPage() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [stage, setStage] = useState('')
  const [page, setPage] = useState(1)
  const { data, isPending } = useApplications({ q: useDebouncedValue(q.trim()), stage, page })

  return (
    <div className="space-y-6">
      <PageHeader title="Applications" sub={data ? `${data.total.toLocaleString()} applications` : 'Every application across all accounts.'} />
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search job, company or person" />
        <div className="overflow-x-auto">
          <Segmented label="Stage" value={stage} onChange={(v) => (setStage(v), setPage(1))} options={STAGES} />
        </div>
      </div>

      <Table columns={COLUMNS}>
        {isPending ? (
          <TableSkeleton cols={COLUMNS.length} />
        ) : data?.items.length === 0 ? (
          <EmptyRow cols={COLUMNS.length} title="No applications match" />
        ) : (
          data?.items.map((a) => (
            <Row key={a.id} onClick={() => void navigate({ to: '/admin/users', search: { user: a.userId } })}>
              <td>
                <span className="block font-medium">{a.title}</span>
                <span className="block text-xs text-fg-subtle">{a.company}</span>
              </td>
              <td>
                <span className="block">{a.userName}</span>
                <span className="block text-xs text-fg-subtle">{a.userEmail}</span>
              </td>
              <td>
                <Badge tone={STAGE_TONES[a.stage] ?? 'neutral'}>{STAGE_LABELS[a.stage] ?? a.stage}</Badge>
              </td>
              <td className="text-fg-muted">{CHANNEL_LABELS[a.channel] ?? a.channel}</td>
              <td className="text-fg-muted">{relativeTime(a.updatedAt)}</td>
            </Row>
          ))
        )}
      </Table>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </div>
  )
}
