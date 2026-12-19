import { ArrowsClockwise } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

const TRIGGER = 64
const REST = 48

/** The page's scroll area. On touch screens, pulling down from the top reloads what's on screen. */
export function PullToRefresh({ className, children }: { className?: string; children: ReactNode }) {
  const qc = useQueryClient()
  const main = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const spinner = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = main.current
    if (!el) return
    let start: { x: number; y: number } | null = null
    let pull = 0
    let busy = false

    const place = (y: number, animate: boolean) => {
      for (const node of [content.current, spinner.current]) if (node) node.style.transition = animate ? 'translate 240ms var(--ease-soft), opacity 240ms' : 'none'
      // No transform at rest, so fixed and sticky children behave normally.
      if (content.current) content.current.style.translate = y ? `0 ${y}px` : ''
      if (spinner.current) {
        spinner.current.style.translate = `-50% ${y - 40}px`
        spinner.current.style.opacity = String(Math.min(1, y / TRIGGER))
        if (!busy) spinner.current.style.rotate = `${y * 4}deg`
      }
    }
    const move = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!start || !t) return
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      if (pull === 0 && (dy < 8 || Math.abs(dx) > dy)) {
        if (dy < -4 || Math.abs(dx) > 8) stop()
        return
      }
      if (e.cancelable) e.preventDefault()
      pull = Math.max(1, Math.min(110, (dy - 8) * 0.5))
      place(pull, false)
    }
    const stop = () => {
      start = null
      el.removeEventListener('touchmove', move)
    }
    const down = (e: TouchEvent) => {
      if (busy || e.touches.length > 1 || el.scrollTop > 0) return
      start = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }
      pull = 0
      el.addEventListener('touchmove', move, { passive: false })
    }
    const up = async () => {
      if (!start) return
      stop()
      const refresh = pull >= TRIGGER
      pull = 0
      if (!refresh) return place(0, true)
      busy = true
      place(REST, true)
      spinner.current?.classList.add('animate-spin')
      // A refresh that answers instantly still shows that it happened.
      await Promise.allSettled([qc.invalidateQueries(), new Promise((r) => setTimeout(r, 500))])
      busy = false
      spinner.current?.classList.remove('animate-spin')
      place(0, true)
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      stop()
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [qc])

  return (
    <main ref={main} data-scroll-restoration-id="page" className={cn('page-scroll relative min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto overscroll-y-contain', className)}>
      <span ref={spinner} aria-hidden className="pointer-events-none absolute top-0 left-1/2 z-10 grid size-8 -translate-x-1/2 -translate-y-10 place-items-center rounded-full bg-surface-3 text-fg opacity-0 lg:hidden">
        <ArrowsClockwise weight="bold" className="size-4" />
      </span>
      <div ref={content}>{children}</div>
    </main>
  )
}
