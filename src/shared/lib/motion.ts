import type { Transition, Variants } from 'motion/react'

/** Motion tokens: mirror the CSS duration and easing tokens in src/styles/tokens.css. */
export const ease = {
  soft: [0.22, 1, 0.36, 1] as const,
}

export const duration = { fast: 0.14, base: 0.22, slow: 0.4 } as const

export const spring = {
  snappy: {
    type: 'spring',
    stiffness: 520,
    damping: 34,
    mass: 0.8,
  } satisfies Transition,
  gentle: { type: 'spring', stiffness: 260, damping: 28 } satisfies Transition,
}

export const fadeUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.slow, ease: ease.soft },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: duration.base, ease: ease.soft },
  },
}

export const stagger = (step = 0.05): Variants => ({
  animate: { transition: { staggerChildren: step } },
})
