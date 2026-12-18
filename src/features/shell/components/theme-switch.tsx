import { Desktop, Moon, Sun } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useTheme, type ThemePreference } from '@/shared/hooks/use-theme'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'

const OPTIONS: { v: ThemePreference; icon: typeof Sun; label: string }[] = [
  { v: 'light', icon: Sun, label: 'Light' },
  { v: 'system', icon: Desktop, label: 'System' },
  { v: 'dark', icon: Moon, label: 'Dark' },
]

export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  return (
    <div role="radiogroup" aria-label="Theme" className={cn('inline-flex rounded-md bg-surface-2 p-0.5', className)}>
      {OPTIONS.map(({ v, icon: Icon, label }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={theme === v}
          aria-label={label}
          onClick={() => setTheme(v)}
          className={cn('relative grid size-7 place-items-center rounded-sm transition-colors', theme === v ? 'text-fg' : 'text-fg-subtle hover:text-fg')}
        >
          {theme === v && <motion.span layoutId="theme-pill" transition={spring.snappy} className="absolute inset-0 rounded-sm bg-surface-1" />}
          <Icon className="relative size-3.5" />
        </button>
      ))}
    </div>
  )
}
