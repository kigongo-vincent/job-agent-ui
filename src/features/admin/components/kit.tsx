import { CaretLeft, CaretRight, MagnifyingGlass, X } from '@phosphor-icons/react'
import { Children, cloneElement, createContext, isValidElement, useContext, type HTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { Badge, Button, Input, Skeleton } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import type { Tone } from '@/shared/lib/tone'
import type { UserStatus } from '../api/types'

/* Building blocks shared by the admin pages: headers, stat tiles, lists, paging. */

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
        {sub && <p className="text-[0.9375rem] text-fg-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Panel({ title, sub, aside, children, className }: { title?: string; sub?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-4 rounded-xl bg-surface-1 p-5 max-sm:p-4', className)}>
      {(title || aside) && (
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            {title && <h2 className="font-semibold text-fg">{title}</h2>}
            {sub && <p className="text-sm text-fg-muted">{sub}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatTile({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface-1 p-4 max-sm:gap-1 max-sm:p-3">
      <div className="flex items-center justify-between gap-2 text-sm text-fg-muted max-sm:text-xs">
        {label}
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-fg-subtle max-sm:hidden [&>svg]:size-4">{icon}</span>
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight text-fg max-sm:text-xl">{value}</p>
      {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="sm:w-72"
      leading={<MagnifyingGlass className="size-4" />}
      trailing={
        value ? (
          <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="hit relative grid size-6 place-items-center rounded-sm hover:bg-surface-3 hover:text-fg">
            <X className="size-3.5" />
          </button>
        ) : undefined
      }
    />
  )
}

/** Column names, so each cell can carry its own label on phones. */
const Columns = createContext<string[]>([])

/** A list of records: a header row of column names, then tonal rows; cards on phones. No rules or borders. */
export function Table({ columns, children, className }: { columns: { label: string; className?: string }[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-xl bg-surface-1 p-2 max-sm:p-1', className)}>
      <table className="records w-full sm:min-w-[44rem] border-separate border-spacing-y-0.5 text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.label} scope="col" className={cn('px-3 py-2 text-left text-xs font-medium text-fg-subtle', c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Columns value={columns.map((c) => c.label)}>{children}</Columns>
        </tbody>
      </table>
    </div>
  )
}

export function Row({ onClick, children, className }: { onClick?: () => void; children: ReactNode; className?: string }) {
  const labels = useContext(Columns)
  return (
    <tr
      onClick={onClick}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()) : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        'text-fg outline-none transition-colors sm:[&>td]:px-3 sm:[&>td]:py-2.5 [&>td:first-child]:rounded-l-md [&>td:last-child]:rounded-r-md',
        onClick && 'cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2',
        className,
      )}
    >
      {Children.map(children, (cell, i) => (isValidElement(cell) ? cloneElement(cell as ReactElement<HTMLAttributes<HTMLElement> & { 'data-label'?: string }>, { 'data-label': labels[i] }) : cell))}
    </tr>
  )
}

export function TableSkeleton({ rows = 6, cols }: { rows?: number; cols: number }) {
  return Array.from({ length: rows }, (_, i) => (
    <tr key={i}>
      {Array.from({ length: cols }, (_, j) => (
        <td key={j} className="px-3 py-3">
          <Skeleton className="h-4 w-full max-w-40" />
        </td>
      ))}
    </tr>
  ))
}

export function EmptyRow({ cols, title, body }: { cols: number; title: string; body?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-3 py-14 text-center">
        <p className="font-medium text-fg">{title}</p>
        {body && <p className="mt-1 text-sm text-fg-muted">{body}</p>}
      </td>
    </tr>
  )
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-fg-muted">
      <span className="tabular-nums">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1">
        <Button size="icon" variant="ghost" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <CaretLeft className="size-4" />
        </Button>
        <span className="px-2 tabular-nums">
          {page} / {last}
        </span>
        <Button size="icon" variant="ghost" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)}>
          <CaretRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}

const STATUS: Record<UserStatus, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'Active' },
  pending: { tone: 'warning', label: 'Not activated' },
  suspended: { tone: 'danger', label: 'Suspended' },
}

export function StatusBadge({ status }: { status: UserStatus }) {
  return (
    <Badge tone={STATUS[status].tone} dot>
      {STATUS[status].label}
    </Badge>
  )
}



/** Native select on the same filled surface as Input. */
export function Select({ value, onChange, options, id, ...aria }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full appearance-none max-sm:h-11 rounded-md bg-surface-2 px-3.5 text-sm text-fg outline-offset-0 transition-colors hover:bg-surface-3 focus:bg-surface-1 focus-visible:outline-2 focus-visible:outline-focus aria-[invalid=true]:bg-danger-soft"
      {...aria}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
