import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { usePhone } from '@/shared/hooks/use-phone'
import { cn } from '@/shared/lib/cn'
import { dismissToast, useToasts, type Toast } from '@/shared/lib/toast'

const ICON = {
  success: <CheckCircle className="size-5 text-success" />,
  error: <WarningCircle className="size-5 text-danger" />,
  info: <Info className="size-5 text-info" />,
} as const

/** Stack of toasts: bottom right, or a banner at the top on phones, clear of buttons (those under an employer's form too) and the keyboard. Mount once. */
export function Toaster() {
  const toasts = useToasts()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-20 sm:w-96 lg:bottom-5 sm:[body:has([data-form-window])_&]:bottom-44">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  )
}

function ToastItem({ toast: t }: { toast: Toast }) {
  const [paused, setPaused] = useState(false)
  const phone = usePhone()
  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => dismissToast(t.id), t.duration)
    return () => clearTimeout(timer)
  }, [paused, t.id, t.duration])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: phone ? -24 : 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, ...(phone ? { y: -24 } : { x: 24 }), transition: { duration: 0.15 } }}
      // Swipe it away.
      drag={phone ? 'y' : false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.9, bottom: 0.1 }}
      onDragEnd={(_, info) => info.offset.y < -24 && dismissToast(t.id)}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      role={t.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex w-full items-start gap-3 rounded-xl bg-surface-3 p-4 ring-1 ring-surface-2"
    >
      <span className="mt-px shrink-0">{ICON[t.tone]}</span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold text-fg">{t.title}</p>
        {t.body && <p className="text-sm text-fg-muted">{t.body}</p>}
      </div>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            t.action!.onClick()
            dismissToast(t.id)
          }}
          className={cn('-my-1 shrink-0 rounded-md px-2.5 py-1 text-sm font-semibold text-primary-ink hover:bg-surface-2')}
        >
          {t.action.label}
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)} className="-m-1 grid size-7 shrink-0 place-items-center rounded-md text-fg-subtle hover:bg-surface-2 hover:text-fg">
        <X weight="regular" className="size-4" />
      </button>
    </motion.div>
  )
}
