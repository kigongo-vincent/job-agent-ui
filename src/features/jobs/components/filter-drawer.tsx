import { Browser, Buildings, EnvelopeSimple, Faders, House, Laptop, Robot } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { Button, Chip, Drawer, Switch } from '@/shared/ui'
import { EMPTY_SEARCH, type JobSearch, type PostedWithin } from '../api/types'
import { activeFilterCount } from '../model/search'

const MODES: {
  value: JobSearch['workModes'][number]
  label: string
  icon: ReactNode
}[] = [
  { value: 'remote', label: 'Remote', icon: <Laptop /> },
  { value: 'hybrid', label: 'Hybrid', icon: <House /> },
  { value: 'onsite', label: 'On-site', icon: <Buildings /> },
]

const CHANNELS: {
  value: JobSearch['channels'][number]
  label: string
  icon: ReactNode
}[] = [
  { value: 'email', label: 'Email', icon: <EnvelopeSimple /> },
  { value: 'form', label: 'Web form', icon: <Browser /> },
  { value: 'ats', label: 'ATS form', icon: <Robot /> },
]

const FIT: { value: number; label: string }[] = [
  { value: 0, label: 'Any fit' },
  { value: 55, label: 'Partial or better' },
  { value: 70, label: 'Good or better' },
  { value: 85, label: 'Great only' },
]

const POSTED: { value: PostedWithin; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: '1d', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
]

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/**
 * Right-hand drawer. Changes are drafted inside it and applied with "Show results",
 * so the list doesn't jump while the user is still choosing.
 */
export function FilterDrawer({ value, onApply }: { value: JobSearch; onApply: (s: JobSearch) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const count = activeFilterCount(value)
  const set = (p: Partial<JobSearch>) => setDraft((d) => ({ ...d, ...p }))

  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (o) setDraft(value) // start from what's applied
        setOpen(o)
      }}
      title="Filters"
      description="Narrow the jobs list."
      trigger={
        <Button variant="secondary" leading={<Faders />} aria-label="Filters" className="shrink-0 max-sm:px-3.5">
          <span className="max-sm:hidden">Filters</span>
          {count > 0 && <span className="min-w-5 rounded-sm bg-primary px-1.5 text-xs leading-5 tabular-nums text-primary-fg">{count}</span>}
        </Button>
      }
      footer={
        <>
          <Button variant="ghost" onClick={() => setDraft({ ...EMPTY_SEARCH, q: draft.q })} disabled={activeFilterCount(draft) === 0}>
            Clear all
          </Button>
          <Button
            className="ml-auto"
            onClick={() => {
              onApply(draft)
              setOpen(false)
            }}
          >
            Show results
          </Button>
        </>
      }
    >
      <div className="space-y-8">
        <Group title="Work style">
          {MODES.map((m) => (
            <Chip key={m.value} icon={m.icon} selected={draft.workModes.includes(m.value)} onToggle={() => set({ workModes: toggle(draft.workModes, m.value) })}>
              {m.label}
            </Chip>
          ))}
        </Group>

        <Group title="How good a fit" radio>
          {FIT.map((f) => (
            <Chip key={f.value} selected={draft.minScore === f.value} onToggle={() => set({ minScore: f.value })}>
              {f.label}
            </Chip>
          ))}
        </Group>

        <Group title="Posted" radio>
          {POSTED.map((p) => (
            <Chip key={p.value} selected={draft.posted === p.value} onToggle={() => set({ posted: p.value })}>
              {p.label}
            </Chip>
          ))}
        </Group>

        <Group title="How to apply">
          {CHANNELS.map((c) => (
            <Chip key={c.value} icon={c.icon} selected={draft.channels.includes(c.value)} onToggle={() => set({ channels: toggle(draft.channels, c.value) })}>
              {c.label}
            </Chip>
          ))}
        </Group>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-fg">More</h3>
          <ToggleRow label="Salary is listed" checked={draft.salaryListed} onChange={(v) => set({ salaryListed: v })} />
          <ToggleRow label="Closes within a week" checked={draft.closingSoon} onChange={(v) => set({ closingSoon: v })} />
        </div>
      </div>
    </Drawer>
  )
}

function Group({ title, radio, children }: { title: string; radio?: boolean; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-sm font-semibold text-fg">
        {title}
        {radio && <span className="ml-2 text-xs font-normal text-fg-subtle">Pick one</span>}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-fg">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </label>
  )
}
