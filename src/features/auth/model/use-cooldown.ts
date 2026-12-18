import { useEffect, useState } from 'react'

/** Counts down whole seconds after start(); used to space out "Resend email". */
export function useCooldown(seconds: number) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return { left, active: left > 0, start: () => setLeft(seconds) }
}
