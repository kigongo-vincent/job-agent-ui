import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn } from '@/shared/lib/cn'
import { percent } from '@/shared/lib/format'
import type { Insights } from '../api/types'

/*
 * Charts for Insights, built on Recharts and styled from the design tokens.
 * Colours come from the --series-* tokens (one fixed order, light and dark steps
 * validated for colour-blind separation), so every chart follows the theme.
 * Text always uses the text tokens; colour only marks the data.
 */

// Raw tokens, not Tailwind's --color-* aliases: Tailwind only emits the aliases it finds
// written out in source, so a name built at runtime (series-1…8) would resolve to nothing.
const S = (n: number) => `var(--series-${n})`
const tick = { fill: 'var(--color-fg-subtle)', fontSize: 12 }
const grid = <CartesianGrid vertical={false} stroke="var(--color-surface-3)" strokeOpacity={0.6} />
const valueLabel = { fill: 'var(--color-fg-muted)', fontSize: 12 }

const useAnimate = () => !useReducedMotion()

type Row = { color?: string; label: string; value: string; strong?: boolean }

/** Tooltip on the inverse surface: title, then one row per series with its swatch. */
function TipBox({ title, rows }: { title?: string; rows: Row[] }) {
  return (
    <div className="min-w-40 rounded-md bg-surface-inverse px-3 py-2 text-fg-inverse">
      {title && <p className="mb-1.5 text-xs opacity-75">{title}</p>}
      <div className="space-y-1">
        {rows.map((r) => (
          <p key={r.label} className="flex items-baseline justify-between gap-5 text-xs">
            <span className="flex items-center gap-1.5 opacity-80">
              {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
              {r.label}
            </span>
            <span className={cn('tabular-nums', r.strong ? 'text-sm font-semibold' : 'font-medium')}>{r.value}</span>
          </p>
        ))}
      </div>
    </div>
  )
}

/** Legend for multi-series charts: swatch, name, optional total. */
export function Legend({ items }: { items: { color: string; label: string; value?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2 text-xs text-fg-muted">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
          {i.value && <span className="font-medium tabular-nums text-fg">{i.value}</span>}
        </li>
      ))}
    </ul>
  )
}

/* ── Activity over time: area + two lines on one axis ───────────────── */

const ACTIVITY = [
  { key: 'sent', label: 'Sent', color: S(1) },
  { key: 'responses', label: 'Replies', color: S(2) },
  { key: 'interviews', label: 'Interviews', color: S(3) },
] as const

export function ActivityChart({ data }: { data: Insights['activity'] }) {
  const animate = useAnimate()
  const total = (k: (typeof ACTIVITY)[number]['key']) => String(data.reduce((n, d) => n + d[k], 0))
  return (
    <div className="space-y-4">
      <Legend
        items={ACTIVITY.map((a) => ({
          color: a.color,
          label: a.label,
          value: total(a.key),
        }))}
      />
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="sent-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={S(1)} stopOpacity={0.28} />
              <stop offset="100%" stopColor={S(1)} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {grid}
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} tickMargin={8} minTickGap={12} />
          <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} width={36} />
          <Tooltip
            cursor={{
              stroke: 'var(--color-fg-subtle)',
              strokeDasharray: '3 3',
            }}
            content={(p) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={String(p.label)}
                  rows={ACTIVITY.map((a, i) => ({
                    color: a.color,
                    label: a.label,
                    value: String(p.payload[0]?.payload[a.key]),
                    strong: i === 0,
                  }))}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="sent"
            stroke={S(1)}
            strokeWidth={2}
            fill="url(#sent-fill)"
            isAnimationActive={animate}
            activeDot={{
              r: 4,
              strokeWidth: 2,
              stroke: 'var(--color-surface-1)',
            }}
          />
          <Line
            type="monotone"
            dataKey="responses"
            stroke={S(2)}
            strokeWidth={2}
            dot={false}
            isAnimationActive={animate}
            activeDot={{
              r: 4,
              strokeWidth: 2,
              stroke: 'var(--color-surface-1)',
            }}
          />
          <Line
            type="monotone"
            dataKey="interviews"
            stroke={S(3)}
            strokeWidth={2}
            dot={false}
            isAnimationActive={animate}
            activeDot={{
              r: 4,
              strokeWidth: 2,
              stroke: 'var(--color-surface-1)',
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ── Funnel: horizontal bars with step conversion ──────────────────── */

export function FunnelChart({ data }: { data: Insights['funnel'] }) {
  const animate = useAnimate()
  const rows = data.map((f, i) => ({ ...f, prev: data[i - 1] }))
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }} barCategoryGap={8}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" tick={{ ...tick, fill: 'var(--color-fg-muted)' }} axisLine={false} tickLine={false} width={76} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-2)' }}
          content={(p) => {
            const d = p.payload?.[0]?.payload as (typeof rows)[number] | undefined
            if (!p.active || !d) return null
            return (
              <TipBox
                title={d.label}
                rows={[
                  {
                    color: S(7),
                    label: 'Count',
                    value: String(d.value),
                    strong: true,
                  },
                  ...(d.prev?.value
                    ? [
                        {
                          label: `of ${d.prev.label.toLowerCase()}`,
                          value: percent(d.value / d.prev.value),
                        },
                      ]
                    : []),
                ]}
              />
            )
          }}
        />
        <Bar dataKey="value" fill={S(7)} radius={[0, 4, 4, 0]} isAnimationActive={animate}>
          <LabelList dataKey="value" position="right" style={{ ...valueLabel, fill: 'var(--color-fg)', fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Outcomes: donut with a total in the middle ────────────────────── */

export function OutcomesDonut({ data }: { data: Insights['outcomes'] }) {
  const animate = useAnimate()
  const total = data.reduce((n, d) => n + d.value, 0)
  const [active, setActive] = useState<number | null>(null)
  const shown = active === null ? null : data[active]
  return (
    <div className="flex flex-col items-center gap-8 sm:flex-row">
      <div className="relative size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="64%"
              outerRadius="100%"
              paddingAngle={2}
              cornerRadius={4}
              stroke="var(--color-surface-1)"
              strokeWidth={2}
              isAnimationActive={animate}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              {data.map((d, i) => (
                <Cell key={d.key} fill={S(i + 1)} opacity={active === null || active === i ? 1 : 0.35} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="text-2xl font-semibold tabular-nums text-fg">{shown ? shown.value : total}</p>
          <p className="text-xs text-fg-muted">{shown ? shown.label : 'applications'}</p>
        </div>
      </div>
      <ul className="grid w-full grid-cols-1 gap-y-2">
        {data.map((d, i) => (
          <li key={d.key} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} className={cn('flex items-center gap-2 text-sm transition-opacity', active !== null && active !== i && 'opacity-50')}>
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: S(i + 1) }} />
            <span className="flex-1 text-fg-muted">{d.label}</span>
            <span className="font-medium tabular-nums text-fg">{d.value}</span>
            <span className="w-10 text-right text-xs tabular-nums text-fg-subtle">{total ? percent(d.value / total) : '–'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ── Rate bars: reply rate per category, label on top ──────────────── */

export function RateBars({ data, color, height = 220 }: { data: { label: string; applied: number; responses: number }[]; color: string; height?: number }) {
  const animate = useAnimate()
  const rows = data.map((d) => ({
    ...d,
    rate: d.applied ? d.responses / d.applied : 0,
  }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
        {grid}
        <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} tickMargin={8} interval={0} />
        <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(v: number) => percent(v)} width={36} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-2)' }}
          content={(p) => {
            const d = p.payload?.[0]?.payload as (typeof rows)[number] | undefined
            if (!p.active || !d) return null
            return (
              <TipBox
                title={d.label}
                rows={[
                  {
                    color,
                    label: 'Reply rate',
                    value: percent(d.rate),
                    strong: true,
                  },
                  { label: 'Replies', value: `${d.responses} of ${d.applied}` },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="rate" fill={color} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={animate}>
          <LabelList dataKey="rate" position="top" formatter={(v) => percent(Number(v))} style={valueLabel} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Reply time histogram ──────────────────────────────────────────── */

export function ReplyTimeChart({ data }: { data: Insights['replyTimes'] }) {
  const animate = useAnimate()
  const total = data.reduce((n, d) => n + d.replies, 0)
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} barCategoryGap={3}>
        {grid}
        <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} tickMargin={8} interval={0} tickFormatter={(v: string) => v.replace(' days', 'd').replace(' day', '')} />
        <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} width={36} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-2)' }}
          content={(p) => {
            const d = p.payload?.[0]?.payload as Insights['replyTimes'][number] | undefined
            if (!p.active || !d) return null
            return (
              <TipBox
                title={d.label}
                rows={[
                  {
                    color: S(5),
                    label: 'Replies',
                    value: String(d.replies),
                    strong: true,
                  },
                  {
                    label: 'Share',
                    value: total ? percent(d.replies / total) : '–',
                  },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="replies" fill={S(5)} radius={[4, 4, 0, 0]} isAnimationActive={animate}>
          <LabelList dataKey="replies" position="top" style={valueLabel} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Salary bands against the user's target ────────────────────────── */

export function SalaryChart({ data }: { data: Insights['salaries'] }) {
  const animate = useAnimate()
  const targetBand = data.bands.find((b) => b.min === data.target)?.label
  const above = data.bands.filter((b) => b.min >= data.target).reduce((n, b) => n + b.jobs, 0)
  const all = data.bands.reduce((n, b) => n + b.jobs, 0)
  return (
    <div className="space-y-4">
      <Legend
        items={[
          {
            color: S(6),
            label: 'At or above your target',
            value: all ? percent(above / all) : '–',
          },
          { color: 'var(--color-surface-3)', label: 'Below your target' },
        ]}
      />
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data.bands} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} barCategoryGap={3}>
          {grid}
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} tickMargin={8} interval={0} />
          <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} width={36} />
          <Tooltip
            cursor={{ fill: 'var(--color-surface-2)' }}
            content={(p) => {
              const d = p.payload?.[0]?.payload as Insights['salaries']['bands'][number] | undefined
              if (!p.active || !d) return null
              return (
                <TipBox
                  title={`UGX ${d.label} / month`}
                  rows={[
                    {
                      color: d.min >= data.target ? S(6) : 'var(--color-surface-3)',
                      label: 'Matched jobs',
                      value: String(d.jobs),
                      strong: true,
                    },
                  ]}
                />
              )
            }}
          />
          {targetBand && (
            <ReferenceLine
              x={targetBand}
              stroke="var(--color-fg-muted)"
              strokeDasharray="4 4"
              position="start"
              label={{
                value: `Your target · ${data.target}M`,
                position: 'insideTopLeft',
                fill: 'var(--color-fg-muted)',
                fontSize: 12,
                dy: -20,
              }}
            />
          )}
          <Bar dataKey="jobs" radius={[4, 4, 0, 0]} isAnimationActive={animate}>
            {data.bands.map((b) => (
              <Cell key={b.label} fill={b.min >= data.target ? S(6) : 'var(--color-surface-3)'} />
            ))}
            <LabelList dataKey="jobs" position="top" style={valueLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ── Skill gaps: horizontal bars ───────────────────────────────────── */

export function SkillGapChart({ data }: { data: Insights['skillGaps'] }) {
  const animate = useAnimate()
  return (
    <ResponsiveContainer width="100%" height={data.length * 40 + 10}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} barCategoryGap={10}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="skill" tick={{ ...tick, fill: 'var(--color-fg-muted)' }} axisLine={false} tickLine={false} width={84} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-2)' }}
          content={(p) => {
            const d = p.payload?.[0]?.payload as Insights['skillGaps'][number] | undefined
            if (!p.active || !d) return null
            return (
              <TipBox
                title={d.skill}
                rows={[
                  {
                    color: S(4),
                    label: 'Matched jobs asking for it',
                    value: String(d.jobs),
                    strong: true,
                  },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="jobs" fill={S(4)} radius={[0, 4, 4, 0]} isAnimationActive={animate}>
          <LabelList dataKey="jobs" position="right" formatter={(v) => `${String(v)} jobs`} style={valueLabel} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ── Best time to apply: day × time-of-day heatmap ─────────────────── */

export function TimingHeatmap({ data }: { data: Insights['timing'] }) {
  const cells = data.flatMap((d) =>
    d.slots.map((s) => ({
      day: d.day,
      ...s,
      rate: s.applied ? s.responses / s.applied : 0,
    })),
  )
  const max = Math.max(...cells.map((c) => c.rate), 0.01)
  const [hover, setHover] = useState<(typeof cells)[number] | null>(null)
  const best = cells.reduce((a, b) => (b.rate > a.rate ? b : a))
  const slots = data[0]?.slots.map((s) => s.slot) ?? []
  const shown = hover ?? best
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[4.5rem_repeat(7,minmax(0,1fr))] gap-1" onMouseLeave={() => setHover(null)}>
        <span />
        {data.map((d) => (
          <span key={d.day} className="pb-1 text-center text-xs text-fg-subtle">
            {d.day}
          </span>
        ))}
        {slots.map((slot) => (
          <div key={slot} className="contents">
            <span className="self-center text-xs text-fg-subtle">{slot}</span>
            {data.map((d) => {
              const c = cells.find((x) => x.day === d.day && x.slot === slot)!
              // One hue, light to dark: mix the series colour into the surface by rate.
              const mix = Math.round(12 + (c.rate / max) * 88)
              return (
                <button
                  key={d.day}
                  type="button"
                  aria-label={`${d.day} ${slot.toLowerCase()}: ${percent(c.rate)} reply rate, ${c.responses} of ${c.applied}`}
                  onMouseEnter={() => setHover(c)}
                  onFocus={() => setHover(c)}
                  onBlur={() => setHover(null)}
                  className={cn('h-9 rounded-[4px] outline-none ring-offset-2 ring-offset-surface-1 transition-transform focus-visible:ring-2 focus-visible:ring-focus', hover === c && 'scale-105')}
                  style={{
                    background: `color-mix(in oklch, ${S(1)} ${mix}%, var(--color-surface-2))`,
                  }}
                />
              )
            })}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-muted" aria-live="polite">
          {hover ? '' : 'Best: '}
          <span className="font-medium text-fg">
            {shown.day} {shown.slot.toLowerCase()}
          </span>{' '}
          · <span className="font-semibold tabular-nums text-fg">{percent(shown.rate)}</span>
        </p>
        <div className="flex items-center gap-2 text-xs text-fg-subtle">
          Low
          <span
            className="h-2 w-16 rounded-full"
            style={{
              background: `linear-gradient(to right, color-mix(in oklch, ${S(1)} 12%, var(--color-surface-2)), ${S(1)})`,
            }}
          />
          More
        </div>
      </div>
    </div>
  )
}
