import { useRef, type PointerEvent } from 'react'
import { isPhone } from '@/shared/hooks/use-phone'

/** On phones, turns a centred modal or side drawer into a sheet attached to the bottom edge. */
export const sheetClass =
  'sheet max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-(--kb) max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-none max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:ring-0 max-sm:max-h-[calc(100dvh-var(--kb)-env(safe-area-inset-top)-1.5rem)]'

/** Space under the last thing in a sheet, clear of the home indicator. */
export const sheetBottom = 'max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]'

/**
 * Drag a sheet down by its top to close it. Spread `handle` on the part that can be
 * grabbed; the sheet follows the finger and either leaves or springs back.
 */
export function useSheetDrag(onClose: () => void) {
  const drag = useRef<{ y: number; at: number; sheet: HTMLElement; moved: boolean } | null>(null)

  const end = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    const dy = e.clientY - d.y
    const speed = dy / Math.max(1, e.timeStamp - d.at)
    if (e.type === 'pointerup' && (dy > d.sheet.offsetHeight / 3 || (dy > 24 && speed > 0.5))) return onClose()
    d.sheet.style.transition = 'translate 260ms var(--ease-soft)'
    d.sheet.style.translate = ''
  }

  return {
    handle: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        const sheet = e.currentTarget.closest<HTMLElement>('.sheet')
        if (!sheet || !isPhone() || (e.target as HTMLElement).closest('button, a, input')) return
        drag.current = { y: e.clientY, at: e.timeStamp, sheet, moved: false }
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current
        if (!d) return
        const dy = e.clientY - d.y
        if (!d.moved) {
          if (Math.abs(dy) < 5) return
          d.moved = true
          e.currentTarget.setPointerCapture(e.pointerId)
          d.sheet.style.transition = 'none'
        }
        // Pulling up resists instead of lifting the sheet off the edge.
        d.sheet.style.translate = `0 ${Math.max(0, dy)}px`
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  }
}

export function Grabber() {
  return <span aria-hidden className="absolute top-2 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-surface-3 sm:hidden" />
}
