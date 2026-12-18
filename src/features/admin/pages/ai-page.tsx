import { ChartBar, Coins, Sparkle, UsersThree } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, ColumnChart, Field, Input, Skeleton, Switch } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { relativeTime, shortDate } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { useAI, useSetAICap, useUpdateAI } from '../api/queries'
import type { AIState } from '../api/types'
import { AIProviderPanel } from '../components/ai-provider-panel'
import { EmptyRow, PageHeader, Panel, Row, Select, StatTile, Table } from '../components/kit'
import { count } from '../model/labels'

/** Costs arrive in millionths of a dollar; caps in cents. */
const usd = (micros: number) => (micros > 0 && micros < 10_000 ? '< $0.01' : `$${(micros / 1_000_000).toFixed(2)}`)
const cents = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`
const CAP_PRESETS = [100, 300, 500, 1000, 2000, 5000]

export function AIPage() {
  const { data, isPending } = useAI()
  const update = useUpdateAI()
  const save = (change: Parameters<typeof update.mutate>[0], done: string) =>
    update.mutate(change, { onSuccess: () => toast.success(done), onError: (e) => toast.error("Couldn't save that", { body: e.message }) })

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI"
        sub={data ? `What AI has cost since ${shortDate(data.month.since)}. Allowances reset on the 1st.` : 'AI provider, usage and limits.'}
        actions={
          data && (
            <label className="flex items-center gap-3 rounded-md bg-surface-2 px-3.5 py-2 text-sm font-medium text-fg">
              {data.settings.enabled ? 'AI is on' : 'AI is off'}
              <Switch label="AI features" checked={data.settings.enabled} onCheckedChange={(enabled) => save({ enabled }, enabled ? 'AI switched on' : 'AI switched off for everyone')} />
            </label>
          )
        }
      />

      {isPending || !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Spent this month"
              icon={<Coins />}
              value={usd(data.month.spentMicros)}
              hint={data.settings.budgetCents ? `of ${cents(data.settings.budgetCents)} budget` : 'No overall budget set'}
            />
            <StatTile label="Calls" icon={<Sparkle />} value={count(data.month.calls)} hint="This month" />
            <StatTile label="Tokens" icon={<ChartBar />} value={count(data.month.inputTokens + data.month.outputTokens)} hint={`${count(data.month.inputTokens)} in · ${count(data.month.outputTokens)} out`} />
            <StatTile
              label="At their cap"
              icon={<UsersThree />}
              value={data.users.filter((u) => u.capCents > 0 && u.spentMicros >= u.capCents * 10_000).length}
              hint={`of ${data.users.length} people`}
            />
          </div>

          <AIProviderPanel key={JSON.stringify(data.settings.provider)} provider={data.settings.provider} />

          <div className="grid gap-4 lg:grid-cols-2">
            <Limits key={`${data.settings.defaultCapCents}-${data.settings.budgetCents}`} state={data} saving={update.isPending} onSave={(c) => save(c, 'Limits saved')} />
            <Panel title="Features" sub="Switch off one feature without touching the rest.">
              <ul className="space-y-2">
                {data.settings.features.map((f) => (
                  <li key={f.key} className="flex items-center gap-3 rounded-md bg-surface-2 px-3.5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">{f.label}</span>
                      <span className="block truncate text-xs text-fg-muted">
                        {f.detail} · {count(f.calls)} calls, {usd(f.spentMicros)} this month
                      </span>
                    </span>
                    <Switch label={f.label} checked={f.enabled} disabled={!data.settings.enabled} onCheckedChange={(on) => save({ features: { [f.key]: on } }, `${f.label} switched ${on ? 'on' : 'off'}`)} />
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <Panel title="Spend per day" sub="This month">
            <ColumnChart
              caption="AI spend per day"
              valueHeading="Spend (cents)"
              data={data.days.map((d) => ({
                key: d.date,
                label: String(new Date(d.date).getDate()),
                value: d.spentMicros / 10_000,
                tooltip: [
                  { label: 'Date', value: shortDate(d.date) },
                  { label: 'Calls', value: count(d.calls) },
                  { label: 'Spent', value: usd(d.spentMicros), strong: true },
                ],
              }))}
            />
          </Panel>

          <People state={data} />

          <Panel title="Recent calls" sub="The last 40, newest first.">
            <Table columns={[{ label: 'When' }, { label: 'Person' }, { label: 'Feature' }, { label: 'Tokens', className: 'hidden md:table-cell' }, { label: 'Cost' }]}>
              {data.calls.length === 0 ? (
                <EmptyRow cols={5} title="No calls yet" body="They appear here as people use AI features." />
              ) : (
                data.calls.map((c) => (
                  <Row key={c.id}>
                    <td className="px-3 py-2.5 text-sm text-fg-muted">{relativeTime(c.createdAt)}</td>
                    <td className="px-3 py-2.5 text-sm text-fg">{c.userName ?? 'Deleted account'}</td>
                    <td className="px-3 py-2.5 text-sm text-fg">
                      {data.settings.features.find((f) => f.key === c.feature)?.label ?? c.feature}
                      <span className="block text-xs text-fg-muted">{c.model}</span>
                    </td>
                    <td className="hidden px-3 py-2.5 text-sm tabular-nums text-fg-muted md:table-cell">
                      {count(c.inputTokens)} in · {count(c.outputTokens)} out
                    </td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-fg">{usd(c.costMicros)}</td>
                  </Row>
                ))
              )}
            </Table>
          </Panel>
        </>
      )}
    </div>
  )
}

function Limits({ state, saving, onSave }: { state: AIState; saving: boolean; onSave: (c: { defaultCapCents: number; budgetCents: number }) => void }) {
  const [cap, setCap] = useState((state.settings.defaultCapCents / 100).toString())
  const [budget, setBudget] = useState((state.settings.budgetCents / 100).toString())
  const capCents = Math.round(Number(cap) * 100)
  const budgetCents = Math.round(Number(budget) * 100)
  const valid = cap !== '' && budget !== '' && capCents >= 0 && budgetCents >= 0 && !Number.isNaN(capCents) && !Number.isNaN(budgetCents)
  const dirty = capCents !== state.settings.defaultCapCents || budgetCents !== state.settings.budgetCents

  return (
    <Panel
      title="Limits"
      sub="In US dollars per month."
      aside={
        dirty && (
          <Button size="sm" loading={saving} disabled={!valid} onClick={() => onSave({ defaultCapCents: capCents, budgetCents })}>
            Save
          </Button>
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Each person" hint="Unless you give someone their own cap below.">
          <Input inputMode="decimal" leading={<span className="text-sm text-fg-muted">$</span>} value={cap} onChange={(e) => setCap(e.target.value)} />
        </Field>
        <Field label="Everyone together" hint="0 means no overall limit.">
          <Input inputMode="decimal" leading={<span className="text-sm text-fg-muted">$</span>} value={budget} onChange={(e) => setBudget(e.target.value)} />
        </Field>
      </div>
    </Panel>
  )
}

function People({ state }: { state: AIState }) {
  const setCap = useSetAICap()
  const def = state.settings.defaultCapCents
  const change = (id: number, name: string, value: string) => {
    const capCents = value === 'default' ? null : Number(value)
    setCap.mutate(
      { id, capCents },
      {
        onSuccess: () => toast.success(capCents === null ? `${name} is back on the default` : capCents === 0 ? `AI is off for ${name}` : `${name} can spend ${cents(capCents)} a month`),
        onError: (e) => toast.error("Couldn't save that", { body: e.message }),
      },
    )
  }

  return (
    <Panel title="People" sub="This month's spend against each person's cap.">
      <Table columns={[{ label: 'Person' }, { label: 'Used' }, { label: 'Calls', className: 'hidden md:table-cell' }, { label: 'Last used', className: 'hidden md:table-cell' }, { label: 'Monthly cap' }]}>
        {state.users.length === 0 ? (
          <EmptyRow cols={5} title="No one yet" />
        ) : (
          state.users.map((u) => {
            const share = u.capCents > 0 ? Math.min(1, u.spentMicros / (u.capCents * 10_000)) : 1
            const options = [
              { value: 'default', label: `Default (${cents(def)})` },
              { value: '0', label: 'Off' },
              ...[...new Set([...CAP_PRESETS, ...(u.customCap && u.capCents > 0 ? [u.capCents] : [])])].sort((a, b) => a - b).map((c) => ({ value: String(c), label: cents(c) })),
            ]
            return (
              <Row key={u.id}>
                <td className="px-3 py-2.5">
                  <span className="block text-sm font-medium text-fg">{u.name}</span>
                  <span className="block truncate text-xs text-fg-muted">{u.email}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm tabular-nums text-fg">
                    {usd(u.spentMicros)}
                    {u.capCents === 0 ? <Badge>AI off</Badge> : share >= 1 && <Badge tone="warning">At cap</Badge>}
                  </span>
                  <span className="mt-1.5 block h-1.5 w-32 overflow-hidden rounded-full bg-surface-3">
                    <span className={cn('block h-full rounded-full', share >= 1 ? 'bg-warning' : 'bg-primary')} style={{ width: `${share * 100}%` }} />
                  </span>
                </td>
                <td className="hidden px-3 py-2.5 text-sm tabular-nums text-fg-muted md:table-cell">{count(u.calls)}</td>
                <td className="hidden px-3 py-2.5 text-sm text-fg-muted md:table-cell">{u.lastUsedAt ? relativeTime(u.lastUsedAt) : 'Never'}</td>
                <td className="w-44 px-3 py-2.5">
                  <Select id={`cap-${u.id}`} value={u.customCap ? String(u.capCents) : 'default'} onChange={(v) => change(u.id, u.name, v)} options={options} />
                </td>
              </Row>
            )
          })
        )}
      </Table>
    </Panel>
  )
}
