import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

type PhotoProps = {
  src: string
  alt: string
  credit: { name: string; source: 'Unsplash' | 'Pexels'; href: string }
  className?: string
  /** Extra classes for the image itself, e.g. a brightness filter. */
  imgClassName?: string
  /** Content laid over the photo; give it a scrim or a bottom fade so text stays readable. */
  children?: ReactNode
}

/** Self-hosted stock photo with its attribution. */
export function Photo({ src, alt, credit, className, imgClassName, children }: PhotoProps) {
  return (
    <figure className={cn('relative overflow-hidden rounded-xl bg-surface-2', className)}>
      <img src={src} alt={alt} loading="lazy" decoding="async" className={cn('absolute inset-0 size-full object-cover', imgClassName)} />
      {children}
      <figcaption className="absolute right-2 top-2 rounded-sm bg-media-scrim px-1.5 py-0.5 text-[0.625rem] text-on-media">
        <a href={credit.href} target="_blank" rel="noreferrer" className="hover:underline">
          {credit.name} · {credit.source}
        </a>
      </figcaption>
    </figure>
  )
}
