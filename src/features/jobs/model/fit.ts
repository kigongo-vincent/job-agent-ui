/**
 * People don't read "92% match", so the score is shown as a plain label plus a
 * five-step meter. The colour carries meaning: strong, fair or weak fit.
 */
export function fitOf(score: number) {
  if (score >= 85) return { label: 'Great fit', steps: 5, tone: 'success' as const }
  if (score >= 70) return { label: 'Good fit', steps: 4, tone: 'success' as const }
  if (score >= 55) return { label: 'Partial fit', steps: 3, tone: 'warning' as const }
  return { label: 'Weak fit', steps: 2, tone: 'neutral' as const }
}
