import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { env } from '@/config/env'
import { InstallButton, Logo, Photo } from '@/shared/ui'
import { fadeUp, stagger } from '@/shared/lib/motion'

type Props = {
  /** Small tinted icon above the title, for status screens (check email, activated…). */
  icon?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  /** Line under the form, e.g. "No account? Sign up". */
  aside?: ReactNode
}

/** Shared frame for every public auth screen: photo on the left, one narrow column on the right. */
export function AuthLayout({ icon, title, subtitle, children, aside }: Props) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Photo fills the full viewport height and stays put while the form side scrolls. */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh">
        <Photo
          src="/images/signin-robert-grant-pexels.jpg"
          // Purely decorative, so screen readers skip it.
          alt=""
          credit={{
            name: 'Robert Grant',
            source: 'Pexels',
            href: 'https://www.pexels.com/photo/futuristic-black-geometric-abstract-design-40849252/',
          }}
          className="h-full rounded-none"
        >
          {/* A dark fade up from the bottom edge keeps the text readable on any photo. */}
          <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-media-fade/80 via-media-fade/40 to-transparent px-10 pt-40 pb-10 text-on-media">
            <div className="max-w-md space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">Your job search, handled</h2>
              <p className="text-sm leading-relaxed opacity-90">Find roles and apply from your own Gmail, while you get on with your day.</p>
            </div>
          </div>
        </Photo>
      </div>

      <section className="flex flex-col px-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-12 lg:px-16">
        <div className="flex min-h-9 items-center justify-between gap-4">
          <Link to="/sign-in" className="rounded-md" aria-label="Njia home">
            <Logo />
          </Link>
          <InstallButton size="sm" />
        </div>
        <motion.div variants={stagger(0.05)} initial="initial" animate="animate" className="mx-auto my-auto w-full max-w-sm space-y-7 py-12 max-sm:space-y-5 max-sm:py-5">
          <motion.div variants={fadeUp} className="space-y-3">
            {icon && <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary-ink [&>svg]:size-5.5">{icon}</span>}
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
              {subtitle && <p className="text-sm leading-relaxed text-fg-muted">{subtitle}</p>}
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="space-y-5">
            {children}
          </motion.div>
          {aside && (
            <motion.p variants={fadeUp} className="text-sm text-fg-muted">
              {aside}
            </motion.p>
          )}
        </motion.div>
        <p className="text-center text-xs text-fg-subtle">
          Designed and built by Vincent Kigongo
          {env.supportEmail && (
            <>
              {' · '}
              <a href={`mailto:${env.supportEmail}`} className="hover:text-fg-muted hover:underline">
                {env.supportEmail}
              </a>
            </>
          )}
        </p>
      </section>
    </main>
  )
}

/** Error or info banner under a form. */
export function FormNote({ tone = 'danger', children }: { tone?: 'danger' | 'info' | 'success'; children: ReactNode }) {
  const tones = { danger: 'bg-danger-soft text-danger-fg', info: 'bg-info-soft text-info-fg', success: 'bg-success-soft text-success-fg' }
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-lg px-3.5 py-3 text-sm leading-relaxed ${tones[tone]}`}>
      {children}
    </div>
  )
}

/** "or" rule between Google and the email form. Drawn with pseudo-element lines, since borders are off-limits. */
export function OrDivider() {
  return <div className="flex items-center gap-3 text-xs text-fg-subtle before:h-px before:flex-1 before:bg-surface-3 after:h-px after:flex-1 after:bg-surface-3">or</div>
}
