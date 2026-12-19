/**
 * Small chart kit built on the design tokens, no chart library.
 *
 * Rules (see the dataviz guidance this follows):
 *  - one series per chart, drawn in the primary hue; text always uses text tokens
 *  - thin bars with 4px rounded data-ends anchored to the baseline, 2px gaps
 *  - recessive grid (surface-3 hairlines), direct value labels kept selective
 *  - every mark is focusable and shows the same tooltip on hover and keyboard focus
 *  - each mark is labelled with its value, so screen readers get every number
 */
import { useId, useState, type ReactNode } from 'react'
import { usePhone } from '@/shared/hooks/use-phone'
import { cn } from '@/shared/lib/cn'

export type TooltipRow = { label: string; value: string; strong?: boolean }

/** One tooltip: value leads, label follows. Sits on the inverse surface. */
function Tooltip({ title, rows, style }: { title: string; rows: TooltipRow[]; style: React.CSSProperties }) {
  return (
    <div role="tooltip" style={style} className="pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-md bg-surface-inverse px-3 py-2 text-fg-inverse">
      <p className="mb-1 text-xs opacity-75">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-baseline justify-between gap-4 text-xs">
          <span className="flex items-center gap-1.5 opacity-75">
            {r.strong && <span className="h-0.5 w-2.5 rounded-full bg-primary" />}
            {r.label}
          </span>
          <span className={cn('tabular-nums', r.strong ? 'text-sm font-semibold' : 'font-medium')}>{r.value}</span>
        </p>
      ))}
    </div>
  )
}

/* ── Horizontal bars: ranked categories ─────────────────────────────── */

export type BarDatum = {
  label: string
  value: number
  display: string
  tooltip: TooltipRow[]
}

export function BarList({ caption, data, className }: { caption: string; data: BarDatum[]; className?: string }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))

  return (
    <figure className={cn('relative', className)} onPointerLeave={() => setActive(null)}>
      <ul className="space-y-0.5" aria-label={caption}>
        {data.map((d, i) => (
          <li
            key={d.label}
            tabIndex={0}
            aria-label={`${d.label}: ${d.display}`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            // The whole row is the hit target, bigger than the bar itself.
            className="relative grid grid-cols-[minmax(5.5rem,8rem)_1fr_auto] items-center gap-3 rounded-md px-1 py-1.5 outline-none focus-visible:bg-surface-2"
          >
            <span className="truncate text-sm text-fg-muted">{d.label}</span>
            <span className="relative h-2.5 rounded-e-[4px] bg-surface-2">
              <span
                className={cn('absolute inset-y-0 left-0 rounded-e-[4px] transition-[width,background-color] duration-500 ease-soft', active === i ? 'bg-primary-strong' : 'bg-primary')}
                style={{ width: `${Math.max(2, (d.value / max) * 100)}%` }}
              />
            </span>
            <span className="min-w-12 text-right text-sm font-medium tabular-nums text-fg">{d.display}</span>
            {active === i && <Tooltip title={d.label} rows={d.tooltip} style={{ left: '50%', top: 0 }} />}
          </li>
        ))}
      </ul>
    </figure>
  )
}

/* ── Columns: a measure over time ───────────────────────────────────── */

export type ColumnDatum = {
  key: string
  label: string
  value: number
  tooltip: TooltipRow[]
}

const niceMax = (n: number) => {
  if (n <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(n))
  return Math.ceil(n / step) * step
}

export function ColumnChart({ caption, data, valueHeading, height: full = 180, footer }: { caption: string; data: ColumnDatum[]; valueHeading: string; height?: number; footer?: ReactNode }) {
  const [active, setActive] = useState<number | null>(null)
  const id = useId()
  const phone = usePhone()
  const height = phone ? Math.min(full, 120) : full
  const top = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const ticks = [top, top / 2, 0]
  // Label only some columns on long series so the axis never collides.
  const every = phone ? Math.ceil(data.length / 7) : data.length > 8 ? 2 : 1

  return (
    <figure aria-labelledby={id} className="space-y-2">
      <figcaption id={id} className="sr-only">
        {caption}
      </figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        {/* y-axis ticks */}
        <div aria-hidden className="relative text-right text-xs tabular-nums text-fg-subtle" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (t / top) * 100}%` }}>
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </span>
          ))}
        </div>

        <div className="relative" style={{ height }} onPointerLeave={() => setActive(null)}>
          {/* recessive grid */}
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 h-px bg-surface-3" style={{ top: `${100 - (t / top) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {data.map((d, i) => (
              <button
                key={d.key}
                type="button"
                tabIndex={0}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${d.label}: ${d.value} ${valueHeading}`}
                // Full-height column is the hit target; the painted bar sits at the baseline.
                className={cn('relative flex h-full flex-1 items-end justify-center rounded-sm outline-none', active === i && 'bg-surface-2')}
              >
                <span
                  className={cn('w-full max-w-7 rounded-t-[4px] transition-[height,background-color] duration-500 ease-soft', active === i ? 'bg-primary-strong' : 'bg-primary')}
                  style={{ height: d.value ? `${(d.value / top) * 100}%` : 2 }}
                />
              </button>
            ))}
          </div>
          {active !== null && data[active] && (
            <Tooltip
              title={data[active].label}
              rows={data[active].tooltip}
              style={{
                left: `${((active + 0.5) / data.length) * 100}%`,
                top: -6,
              }}
            />
          )}
        </div>

        {/* x-axis labels */}
        <span />
        <div aria-hidden className="mt-1.5 flex gap-0.5">
          {data.map((d, i) => (
            <span key={d.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap text-xs text-fg-subtle">
              {i % every === 0 ? d.label : ''}
            </span>
          ))}
        </div>
      </div>
      {footer}
    </figure>
  )
}
