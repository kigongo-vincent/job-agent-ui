import { AnimatePresence, motion } from 'motion/react'
import { useApplicationActivity, useRevealedSteps } from '../model/use-live'
import type { AgentActivity } from '../api/types'
import { KindIcon, WorkingDots } from './kind-icon'

/** A line on an application card while the agent works on it: drafting, writing, sending. */
export function AgentLine({ applicationId }: { applicationId: string }) {
  const activity = useApplicationActivity(applicationId)
  return <AnimatePresence initial={false}>{activity && <Line key={activity.id} activity={activity} />}</AnimatePresence>
}

function Line({ activity }: { activity: AgentActivity }) {
  const { steps, status } = useRevealedSteps(activity)
  const step = steps.at(-1)
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="flex items-center gap-2.5 rounded-md bg-surface-1 py-1.5 pr-2.5 pl-1.5" aria-live="polite">
        <KindIcon kind={activity.kind} status={status} className="size-7 rounded-md" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={step?.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="min-w-0 flex-1 truncate text-xs text-fg">
            {step?.text}
            {status === 'running' && <WorkingDots className="ml-1.5 text-fg-muted" />}
          </motion.p>
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
