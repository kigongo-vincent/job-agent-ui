/**
 * Semantic tones. Use a tone only when the colour MEANS something
 * (status, outcome, risk). Decorative colour is not part of this system:
 * default to neutral surfaces. `primary` marks selection or the main action.
 * Class strings are spelled out in full so Tailwind can see them.
 */
export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** Tinted surface + matching text */
export const toneSoft: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-fg-muted',
  primary: 'bg-primary-soft text-primary-soft-fg',
  success: 'bg-success-soft text-success-fg',
  warning: 'bg-warning-soft text-warning-fg',
  danger: 'bg-danger-soft text-danger-fg',
  info: 'bg-info-soft text-info-fg',
}

/** Solid indicator colour (dots, bars) */
export const toneSolid: Record<Tone, string> = {
  neutral: 'bg-fg-subtle',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
}

/** Text or icon colour on a neutral surface */
export const toneText: Record<Tone, string> = {
  neutral: 'text-fg-muted',
  primary: 'text-primary-ink',
  success: 'text-success-fg',
  warning: 'text-warning-fg',
  danger: 'text-danger-fg',
  info: 'text-info-fg',
}
