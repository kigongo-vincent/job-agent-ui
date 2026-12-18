import { useEffect, type RefObject } from 'react'

/**
 * Marks a scroll container with data-scrolled (moved off the top) and data-scroll-down
 * (moving down, past `hideAfter`). CSS uses them to hide the sticky page header while
 * reading down and bring it back on the first scroll up. Sets attributes directly, so
 * scrolling never re-renders React.
 */
export function useScrollDirection(ref: RefObject<HTMLElement | null>, { hideAfter = 96, tolerance = 6 } = {}) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let last = el.scrollTop
    let frame = 0
    const update = () => {
      frame = 0
      const y = el.scrollTop
      el.toggleAttribute('data-scrolled', y > 4)
      // A menu or pop-up opened from the bar (e.g. Pause) is anchored to it: keep the bar
      // in place while it's open, or the menu would slide off-screen with it.
      if (el.querySelector('.page-header [aria-expanded="true"], .page-header [data-state="open"]')) {
        el.removeAttribute('data-scroll-down')
        last = y
        return
      }
      if (Math.abs(y - last) < tolerance) return // ignore jitter and momentum wobble
      el.toggleAttribute('data-scroll-down', y > last && y > hideAfter)
      last = y
    }
    const onScroll = () => (frame ||= requestAnimationFrame(update))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [ref, hideAfter, tolerance])
}
