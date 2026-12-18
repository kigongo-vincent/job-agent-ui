import { CheckCircle, EnvelopeSimpleOpen, FileText, MagnifyingGlass, PaperPlaneTilt, PenNib, ScanSmiley, WarningCircle } from '@phosphor-icons/react'
import { motion, useReducedMotion, type TargetAndTransition } from 'motion/react'
import { cn } from '@/shared/lib/cn'
import { toneSoft, type Tone } from '@/shared/lib/tone'
import type { ActivityKind, ActivityStatus } from '../api/types'

const ICON = {
  find: MagnifyingGlass,
  draft: FileText,
  letter: PenNib,
  send: PaperPlaneTilt,
  inbox: EnvelopeSimpleOpen,
  cv: ScanSmiley,
} as const

/** Each kind of work moves the way the work feels: searching circles, writing scribbles, sending flies off. */
const WORKING: Record<ActivityKind, TargetAndTransition> = {
  find: { x: [0, 3, 0, -3, 0], y: [-3, 0, 3, 0, -3], transition: { duration: 1.6, repeat: Infinity, ease: 'linear' } },
  draft: { y: [0, -2, 0], rotate: [0, -4, 0], transition: { duration: 1.1, repeat: Infinity, ease: 'easeInOut' } },
  letter: { x: [-3, 3, -3], rotate: [-12, 6, -12], transition: { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } },
  send: { x: [0, 14, -14, 0], y: [0, -10, 10, 0], opacity: [1, 0, 0, 1], transition: { duration: 1.4, repeat: Infinity, times: [0, 0.45, 0.55, 1], ease: 'easeInOut' } },
  inbox: { y: [0, -3, 0], transition: { duration: 0.8, repeat: Infinity, ease: 'easeInOut' } },
  cv: { scale: [1, 1.12, 1], transition: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } },
}

const STATUS_TONE: Record<ActivityStatus, Tone> = { running: 'primary', done: 'success', failed: 'danger' }

/** A kind's icon in its tinted tile, animated while the agent works and settling when it's done. */
export function KindIcon({ kind, status, className }: { kind: ActivityKind; status: ActivityStatus; className?: string }) {
  const reduce = useReducedMotion()
  const Icon = ICON[kind]
  return (
    <span className={cn('relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg transition-colors', toneSoft[STATUS_TONE[status]], className)}>
      {status === 'running' ? (
        <motion.span key="working" animate={reduce ? undefined : WORKING[kind]} className="grid place-items-center">
          <Icon className="size-[1.125rem]" />
        </motion.span>
      ) : (
        <motion.span key={status} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: status === 'failed' && !reduce ? [0, -10, 10, -6, 0] : 0 }} transition={{ type: 'spring', stiffness: 520, damping: 22 }} className="grid place-items-center">
          {status === 'failed' ? <WarningCircle className="size-[1.125rem]" /> : <CheckCircle className="size-[1.125rem]" />}
        </motion.span>
      )}
      {status === 'running' && kind === 'cv' && !reduce && (
        <motion.span aria-hidden className="absolute inset-x-1.5 h-0.5 rounded-full bg-current opacity-50" animate={{ top: ['18%', '78%', '18%'] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
      )}
    </span>
  )
}

/** Three dots that take turns, for "still working on it". */
export function WorkingDots({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  return (
    <span aria-hidden className={cn('inline-flex items-center gap-0.5 align-middle', className)}>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-1 rounded-full bg-current" animate={reduce ? { opacity: 0.6 } : { opacity: [0.25, 1, 0.25] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }} />
      ))}
    </span>
  )
}
