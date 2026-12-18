import { DotsThree, PencilSimple, Plus, SealCheck, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { Button, CompanyLogo, Menu, MenuItem } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { confirm } from '@/shared/lib/confirm'
import { toast } from '@/shared/lib/toast'
import { useCompanies, useDeleteCompany } from '../api/queries'
import type { AdminCompany } from '../api/types'
import { CompanyForm } from '../components/company-form'
import { EmptyRow, PageHeader, Pager, Row, SearchBox, Table, TableSkeleton } from '../components/kit'

const COLUMNS = [{ label: 'Company' }, { label: 'Industry' }, { label: 'Headquarters' }, { label: 'Jobs', className: 'text-right' }, { label: 'Applications', className: 'text-right' }, { label: '' }]

export function CompaniesPage() {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data, isPending } = useCompanies({ q: useDebouncedValue(q.trim()), page })
  const remove = useDeleteCompany()
  const [editing, setEditing] = useState<AdminCompany | null>(null)
  const [open, setOpen] = useState(false)
  const edit = (c: AdminCompany | null) => (setEditing(c), setOpen(true))

  const destroy = async (c: AdminCompany) => {
    if (c.jobs > 0) return toast.error(`${c.name} still has ${c.jobs} jobs`, { body: 'Remove its jobs first.' })
    const ok = await confirm({ title: `Remove ${c.name}?`, confirmLabel: 'Remove company', danger: true })
    if (ok) remove.mutate(c.id, { onSuccess: () => toast.success('Company removed'), onError: (e) => toast.error("Couldn't remove it", { body: e.message }) })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        sub={data ? `${data.total.toLocaleString()} employers` : 'The employers jobs belong to.'}
        actions={
          <Button leading={<Plus className="size-4" />} onClick={() => edit(null)}>
            Add company
          </Button>
        }
      />
      <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search name, industry or place" />

      <Table columns={COLUMNS}>
        {isPending ? (
          <TableSkeleton cols={COLUMNS.length} />
        ) : data?.items.length === 0 ? (
          <EmptyRow cols={COLUMNS.length} title="No companies match" />
        ) : (
          data?.items.map((c) => (
            <Row key={c.id} onClick={() => edit(c)}>
              <td>
                <span className="flex items-center gap-3">
                  <CompanyLogo name={c.name} src={c.logo} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-medium">
                      {c.name}
                      {c.verified && <SealCheck aria-label="Verified" className="size-4 text-primary-ink" />}
                    </span>
                    {c.tagline && <span className="block truncate text-xs text-fg-subtle">{c.tagline}</span>}
                  </span>
                </span>
              </td>
              <td className="text-fg-muted">{c.industry || '—'}</td>
              <td className="text-fg-muted">{c.headquarters || '—'}</td>
              <td className="text-right tabular-nums">{c.jobs}</td>
              <td className="text-right tabular-nums">{c.applications}</td>
              <td className="w-12" onClick={(e) => e.stopPropagation()}>
                <Menu
                  label={`${c.name} options`}
                  trigger={
                    <Button size="icon" variant="ghost" aria-label={`${c.name} options`}>
                      <DotsThree weight="bold" className="size-5" />
                    </Button>
                  }
                >
                  <MenuItem icon={<PencilSimple />} onSelect={() => edit(c)}>
                    Edit
                  </MenuItem>
                  <MenuItem icon={<Trash />} danger onSelect={() => void destroy(c)}>
                    Remove
                  </MenuItem>
                </Menu>
              </td>
            </Row>
          ))
        )}
      </Table>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}

      <CompanyForm company={editing} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
