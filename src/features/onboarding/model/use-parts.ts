import { useState } from 'react'

/**
 * Splits a step into short screens ("parts") so each screen asks one thing.
 * Back on the first part leaves the step; Continue on the last part submits.
 */
export function useParts<T extends string>(parts: readonly T[], onExitBack?: () => void) {
  const [index, setIndex] = useState(0)
  const part = parts[index] as T
  return {
    part,
    index,
    total: parts.length,
    isFirst: index === 0,
    isLast: index === parts.length - 1,
    next: () => setIndex((i) => Math.min(i + 1, parts.length - 1)),
    back: index > 0 ? () => setIndex((i) => i - 1) : onExitBack,
    goTo: (p: T) => setIndex(Math.max(0, parts.indexOf(p))),
  }
}
