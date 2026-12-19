import { ArrowDownRight, ArrowUpRight, CalendarCheck, ChartLineUp, ChatCircleText, Clock, GhostIcon, Lightbulb, PaperPlaneTilt, Trophy, TrendUp, Warning } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { EmptyState, Segmented, Skeleton } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { fadeUp, stagger } from '@/shared/lib/motion'
import { percent } from '@/shared/lib/format'
import { useInsights } from '../api/queries'
import type { Insights, Kpi, Period } from '../api/types'
import { ActivityChart, FunnelChart, OutcomesDonut, RateBars, ReplyTimeChart, SalaryChart, SkillGapChart, TimingHeatmap } from '../components/viz'

const PERIODS: { value: Period; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
]

const PERIOD_WORDS: Record<Period, string> = {
  '7d': 'last 7 days',
  '30d': 'last 30 days',
  '90d': 'last 90 days',
}

export function InsightsPage() {
  const [period, setPeriod] = useState<Period>('30d')
  const { data, isPending, isError, error, isPlaceholderData } = useInsights(period)

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Insights</h1>
          <p className="text-[0.9375rem] text-fg-muted">What's working, and what to change.</p>
        </div>
        {/* One filter row; it scopes every number below. */}
        <Segmented label="Period" value={period} onChange={setPeriod} options={PERIODS} className="self-start sm:self-auto" />
      </header>

      {isPending ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
      ) : data.funnel[1]?.value === 0 ? (
        <EmptyState icon={<ChartLineUp />} title="Not enough data yet" body="Insights appear once the agent has found and applied to a few jobs." />
      ) : (
        // While another period loads, keep the current charts on screen, dimmed.
        <motion.div variants={stagger(0.04)} initial="initial" animate="animate" className={cn('grid gap-4 transition-opacity lg:grid-cols-2', isPlaceholderData && 'opacity-60')}>
          <Kpis kpis={data.kpis} period={period} />

          <Card title="Activity" sub={period === '7d' ? 'Per day' : 'Per week'} className="lg:col-span-2">
            <ActivityChart data={data.activity} />
          </Card>

          <Card title="Next steps" sub="From your numbers" icon={<Lightbulb />}>
            <Tips tips={data.tips} />
          </Card>

          <Card title="Funnel" sub="How far applications get">
            <FunnelChart data={data.funnel} />
          </Card>

          <Card title="Where things stand" sub="All applications">
            <OutcomesDonut data={data.outcomes} />
          </Card>

          <Card title="Reply time" sub="Days to first reply">
            <ReplyTimeChart data={data.replyTimes} />
          </Card>

          <Card title="Replies by source" sub="Reply rate">
            <RateBars data={[...data.sources].sort((a, b) => b.responses / b.applied - a.responses / a.applied).map((s) => ({ ...s, label: s.name }))} color="var(--series-3)" />
          </Card>

          <Card title="Replies by fit" sub="Reply rate">
            <RateBars data={data.byFit} color="var(--series-2)" />
          </Card>

          <Card title="Best time to apply" sub="Reply rate by send time">
            <TimingHeatmap data={data.timing} />
          </Card>

          <Card title="Skills you're missing" sub="Most asked for">
            <SkillGapChart data={data.skillGaps} />
          </Card>

          <Card title="Salaries" sub="Monthly, UGX, vs your target" className="lg:col-span-2">
            <SalaryChart data={data.salaries} />
          </Card>
        </motion.div>
      )}
    </div>
  )
}

function Card({ title, sub, icon, className, children }: { title: string; sub: string; icon?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <motion.section variants={fadeUp} className={cn('min-w-0 space-y-5 rounded-xl bg-surface-1 p-5 max-sm:space-y-4 max-sm:p-4 sm:p-6', className)}>
      <div className="flex items-start gap-3">
        {icon && <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-ink [&_svg]:size-4.5">{icon}</span>}
        <div className="space-y-0.5">
          <h2 className="font-semibold text-fg">{title}</h2>
          <p className="text-sm text-fg-muted">{sub}</p>
        </div>
      </div>
      {children}
    </motion.section>
  )
}

/* ── Headline numbers with a trend against the period before ───────── */

type KpiDef = {
  key: keyof Insights['kpis']
  label: string
  icon: ReactNode
  format: (n: number) => string
  lowerIsBetter?: boolean
}

const KPIS: KpiDef[] = [
  {
    key: 'applied',
    label: 'Applications sent',
    icon: <PaperPlaneTilt />,
    format: String,
  },
  {
    key: 'responseRate',
    label: 'Reply rate',
    icon: <ChatCircleText />,
    format: percent,
  },
  {
    key: 'interviewRate',
    label: 'Interview rate',
    icon: <CalendarCheck />,
    format: percent,
  },
  {
    key: 'avgResponseDays',
    label: 'Average reply time',
    icon: <Clock />,
    format: (n) => `${n} days`,
    lowerIsBetter: true,
  },
  {
    key: 'ghostRate',
    label: 'Ghosted',
    icon: <GhostIcon />,
    format: percent,
    lowerIsBetter: true,
  },
  { key: 'offers', label: 'Offers', icon: <Trophy />, format: String },
]

function Kpis({ kpis, period }: { kpis: Insights['kpis']; period: Period }) {
  return (
    <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4 max-sm:gap-2.5 sm:grid-cols-3 lg:col-span-2">
      {KPIS.map((k) => (
        <Stat key={k.key} def={k} kpi={kpis[k.key]} period={period} />
      ))}
    </motion.div>
  )
}

function Stat({ def, kpi, period }: { def: KpiDef; kpi: Kpi; period: Period }) {
  const change = kpi.previous ? (kpi.value - kpi.previous) / kpi.previous : 0
  const flat = Math.abs(change) < 0.02
  const good = def.lowerIsBetter ? change < 0 : change > 0
  const Arrow = change > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <div className="space-y-3 rounded-xl bg-surface-1 p-4 max-sm:space-y-1 max-sm:p-3 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-fg-muted max-sm:text-xs [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle">
        {def.icon}
        <span className="truncate">{def.label}</span>
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight text-fg max-sm:text-xl">{def.format(kpi.value)}</p>
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-fg-subtle">
        {flat ? (
          <span className="whitespace-nowrap">No change</span>
        ) : (
          <span className={cn('flex shrink-0 items-center gap-0.5 font-medium', good ? 'text-success-fg' : 'text-danger-fg')}>
            <Arrow weight="bold" className="size-3.5" aria-hidden />
            <span className="sr-only">{change > 0 ? 'Up' : 'Down'}</span>
            {percent(Math.abs(change))}
          </span>
        )}
        <span className="whitespace-nowrap max-sm:hidden">vs {PERIOD_WORDS[period]}</span>
      </p>
    </div>
  )
}

/* ── Suggestions ───────────────────────────────────────────────────── */

const TIP_ICON = {
  good: {
    icon: <TrendUp />,
    tone: 'bg-success-soft text-success-fg',
    label: 'Working well',
  },
  warn: {
    icon: <Warning />,
    tone: 'bg-warning-soft text-warning-fg',
    label: 'Worth changing',
  },
  idea: {
    icon: <Lightbulb />,
    tone: 'bg-info-soft text-info-fg',
    label: 'Idea',
  },
} as const

function Tips({ tips }: { tips: Insights['tips'] }) {
  return (
    <ul className="space-y-4">
      {tips.map((t) => {
        const s = TIP_ICON[t.tone]
        return (
          <li key={t.text} className="flex gap-3">
            <span className={cn('grid size-7 shrink-0 place-items-center rounded-full [&_svg]:size-4', s.tone)} aria-label={s.label} role="img">
              {s.icon}
            </span>
            <p className="text-sm leading-relaxed text-fg">{t.text}</p>
          </li>
        )
      })}
    </ul>
  )
}
