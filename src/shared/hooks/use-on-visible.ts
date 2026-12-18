import { useEffect, useRef } from 'react'

/**
 * Calls `onVisible` when the returned ref's element comes within `margin` of the
 * viewport. Used as the sentinel for infinite scroll.
 */
export function useOnVisible<T extends Element>(onVisible: () => void, { enabled = true, margin = '600px' } = {}) {
  const ref = useRef<T>(null)
  const cb = useRef(onVisible)
  useEffect(() => {
    cb.current = onVisible
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && cb.current(), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [enabled, margin])
  return ref
}
