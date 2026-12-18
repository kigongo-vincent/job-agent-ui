import type { ReactNode } from 'react'
import { Badge } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { fitOf } from '../model/fit'

const meterFill = {
  success: 'bg-success',
  warning: 'bg-warning',
  neutral: 'bg-fg-subtle',
} as const
const fitText = {
  success: 'text-success-fg',
  warning: 'text-warning-fg',
  neutral: 'text-fg-muted',
} as const

/** Fit as a plain label plus a five-step meter (people don't read raw scores). */
export function FitMeter({ score, className }: { score: number; className?: string }) {
  const fit = fitOf(score)
  return (
    <div className={cn('flex flex-col items-end gap-1', className)} aria-label={`${fit.label}: ${fit.steps} out of 5`}>
      <span className={cn('text-xs font-semibold', fitText[fit.tone])}>{fit.label}</span>
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={cn('h-1 w-3 rounded-full', i < fit.steps ? meterFill[fit.tone] : 'bg-surface-3')} />
        ))}
      </span>
    </div>
  )
}

/** A labelled fact: small icon + label above, value below. Use inside a <dl>. */
export function Fact({ icon, label, children, className }: { icon: ReactNode; label: string; children: ReactNode; className?: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
        <span className="text-sm">{icon}</span>
        {label}
      </dt>
      <dd className={cn('text-sm font-medium text-fg', className)}>{children}</dd>
    </div>
  )
}

export function SkillList({ title, skills, tone }: { title: string; skills: string[]; tone: 'success' | 'neutral' }) {
  return (
    <div className="space-y-2.5 rounded-lg bg-surface-2 p-4">
      <p className="text-sm font-medium text-fg-muted">{title}</p>
      {skills.length ? (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <Badge key={s} tone={tone}>
              {s}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-fg-subtle">None</p>
      )}
    </div>
  )
}

/** A titled block inside the details drawer. */
export function DetailSection({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
        {icon && <span className="text-sm">{icon}</span>}
        {title}
      </h3>
      {children}
    </section>
  )
}
