import { useState, type SyntheticEvent } from 'react'
import { cn } from '@/shared/lib/cn'

const sizes = {
  sm: 'size-10 text-sm rounded-lg',
  md: 'size-12 text-base rounded-lg',
  lg: 'size-14 text-lg rounded-xl',
} as const
const padding = { sm: 'p-1.5', md: 'p-2', lg: 'p-2' } as const

/** Logos already checked, so each is measured once per session. */
const fullBleed = new Map<string, boolean>()

/**
 * A logo that is itself a solid coloured square (Canonical, Microsoft, Vercel…) should fill
 * the tile; one drawn on transparency or white should sit padded on it. Decide by sampling
 * the four corners just inside the edge (so rounded corners don't count): all opaque and
 * not near-white means a full-bleed logo. Logos are served from our own origin, so reading
 * pixels is allowed; if it fails for any reason, the logo stays padded.
 */
function isFullBleed(img: HTMLImageElement) {
  try {
    const n = 32
    const c = document.createElement('canvas')
    c.width = c.height = n
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return false
    ctx.drawImage(img, 0, 0, n, n)
    const at = Math.round(n * 0.12)
    const far = n - 1 - at
    return [
      [at, at],
      [far, at],
      [at, far],
      [far, far],
    ].every(([x, y]) => {
      const [r, g, b, a] = ctx.getImageData(x!, y!, 1, 1).data
      return a! > 220 && (r! + g! + b!) / 3 < 235
    })
  } catch {
    return false
  }
}

/**
 * Company logo, never cropped badly or stretched. Full-bleed logos fill the tile; others
 * are contained with padding on a light tile. Falls back to initials on a neutral tile
 * when there's no logo or it fails to load.
 */
export function CompanyLogo({ name, src, size = 'md', className }: { name: string; src: string | null; size?: keyof typeof sizes; className?: string }) {
  const [failed, setFailed] = useState(false)
  // Each instance keeps its own answer; the shared cache only saves re-measuring.
  const [full, setFull] = useState(() => (src ? fullBleed.get(src) === true : false))
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (!src) return
    if (!fullBleed.has(src)) fullBleed.set(src, isFullBleed(e.currentTarget))
    setFull(fullBleed.get(src) === true)
  }

  const showImg = !!src && !failed
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden font-semibold', showImg ? 'bg-logo-tile' : 'bg-surface-3 text-fg-muted', sizes[size], !(showImg && full) && padding[size], className)} aria-hidden>
      {showImg ? <img src={src} alt="" loading="lazy" onLoad={onLoad} onError={() => setFailed(true)} className={cn('size-full', showImg && full ? 'object-cover' : 'object-contain')} /> : initials}
    </span>
  )
}
