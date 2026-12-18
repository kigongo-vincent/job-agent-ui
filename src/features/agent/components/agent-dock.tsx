import { CaretDown, ClockCounterClockwise, Robot, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { relativeTime } from '@/shared/lib/format'
import { spring } from '@/shared/lib/motion'
import { useAgentStream } from '../api/stream'
import type { AgentActivity } from '../api/types'
import { useLiveActivities, useRevealedSteps } from '../model/use-live'
import { KindIcon, WorkingDots } from './kind-icon'

/**
 * Bottom-right corner of the app: what the agent is doing right now, step by step,
 * and what it did lately. Mount once inside the signed-in shell.
 */
export function AgentDock() {
  useAgentStream()
  const { live, all } = useLiveActivities()
  const [open, setOpen] = useState(false)
  const current = live[0]

  return (
    <div className="pointer-events-none fixed right-4 bottom-20 z-30 flex w-[min(23rem,calc(100vw-2rem))] flex-col items-end gap-2 lg:right-6 lg:bottom-6">
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <History key="history" activities={all} onClose={() => setOpen(false)} />
        ) : current ? (
          <LiveCard key="live" activity={current} more={live.length - 1} onOpen={() => setOpen(true)} />
        ) : (
          <motion.button
            key="idle"
            type="button"
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={spring.snappy}
            onClick={() => setOpen(true)}
            className="pointer-events-auto flex items-center gap-2 rounded-full bg-surface-inverse py-2 pr-4 pl-3 text-sm font-medium text-fg-inverse"
            aria-label="What the agent did lately"
          >
            <span className="relative grid size-5 place-items-center">
              <Robot className="size-[1.125rem]" />
              <motion.span aria-hidden className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-success" animate={{ opacity: [1, 0.35, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
            </span>
            Agent
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

function LiveCard({ activity, more, onOpen }: { activity: AgentActivity; more: number; onOpen: () => void }) {
  const { steps, status } = useRevealedSteps(activity)
  const last = steps.length - 1
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.96 }}
      transition={spring.gentle}
      aria-live="polite"
      className="pointer-events-auto w-full space-y-3 rounded-xl bg-surface-inverse p-4 text-fg-inverse"
    >
      <header className="flex items-center gap-3">
        <KindIcon kind={activity.kind} status={status} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{activity.title}</p>
          <p className="text-xs text-fg-inverse/65">{status === 'running' ? 'Working on it' : status === 'done' ? 'Done' : 'Stopped'}</p>
        </div>
        <button type="button" onClick={onOpen} className="grid size-8 place-items-center rounded-md text-fg-inverse/70 transition-colors hover:text-fg-inverse" aria-label="Show recent agent activity">
          <ClockCounterClockwise className="size-4" />
        </button>
      </header>
      <ol className="space-y-1.5">
        <AnimatePresence initial={false}>
          {steps.slice(-4).map((step, i, shownSteps) => {
            const isLast = i === shownSteps.length - 1 && last >= 0
            const outcome = isLast && status !== 'running'
            return (
              <motion.li
                key={step.at + step.text}
                layout
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={spring.gentle}
                className={cn('flex items-start gap-2 text-sm', isLast ? 'text-fg-inverse' : 'text-fg-inverse/55', outcome && 'font-medium')}
              >
                <span className={cn('mt-[0.45rem] size-1.5 shrink-0 rounded-full', isLast && status === 'running' ? 'bg-primary' : outcome && status === 'failed' ? 'bg-danger' : outcome ? 'bg-success' : 'bg-current opacity-50')} />
                <span className="min-w-0">
                  {step.text}
                  {isLast && status === 'running' && <WorkingDots className="ml-1.5" />}
                </span>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
      {more > 0 && (
        <button type="button" onClick={onOpen} className="text-xs font-medium text-fg-inverse/70 hover:text-fg-inverse">
          +{more} more going on
        </button>
      )}
    </motion.section>
  )
}

function History({ activities, onClose }: { activities: AgentActivity[]; onClose: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null)
  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={spring.gentle}
      className="pointer-events-auto flex max-h-[min(32rem,calc(100dvh-8rem))] w-full flex-col rounded-xl bg-surface-inverse text-fg-inverse"
    >
      <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
        <h2 className="text-sm font-semibold">What the agent did</h2>
        <button type="button" onClick={onClose} className="grid size-8 place-items-center rounded-md text-fg-inverse/70 hover:text-fg-inverse" aria-label="Close">
          <X className="size-4" />
        </button>
      </header>
      {activities.length === 0 ? (
        <p className="px-4 pb-5 text-sm text-fg-inverse/65">Nothing yet. When the agent finds jobs, prepares or sends applications, or reads replies, you'll see it here as it happens.</p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2">
          {activities.map((a) => {
            const isOpen = expanded === a.id
            return (
              <li key={a.id}>
                <button type="button" onClick={() => setExpanded(isOpen ? null : a.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-fg-inverse/8">
                  <KindIcon kind={a.kind} status={a.status} className="size-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.title}</span>
                    <span className="block truncate text-xs text-fg-inverse/60">
                      {a.steps.at(-1)?.text} · {relativeTime(a.updatedAt)}
                    </span>
                  </span>
                  <CaretDown className={cn('size-3.5 shrink-0 text-fg-inverse/50 transition-transform', isOpen && 'rotate-180')} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-1 overflow-hidden pr-2 pb-2 pl-[3.25rem] text-xs text-fg-inverse/70">
                      {a.steps.map((s) => (
                        <li key={s.at + s.text}>{s.text}</li>
                      ))}
                    </motion.ol>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
      )}
    </motion.section>
  )
}
