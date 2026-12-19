import { useSyncExternalStore } from 'react'

/** Chromium's install event, not yet in TypeScript's DOM types. */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/**
 * How this browser installs the app: its own dialog, or steps the person
 * follows by hand. Null when it's already installed or can't be.
 */
export type InstallWay = 'dialog' | 'ios' | 'mac' | 'menu' | null

const standalone = window.matchMedia('(display-mode: standalone)')
const ua = navigator.userAgent
// iPads say they're Macs, but Macs have no touch screen.
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
const macSafari = !ios && /Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)[.\d]* Safari/.test(ua)
const firefoxAndroid = /Android/.test(ua) && /Firefox/.test(ua)

let offer: InstallEvent | null = null
let declined = false
let installed = standalone.matches || (navigator as { standalone?: boolean }).standalone === true

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

// Chromium sends this once, often before React renders, so main.tsx loads this
// file first. It isn't sent when the app is already installed.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as InstallEvent
  changed()
})
window.addEventListener('appinstalled', () => {
  installed = true
  offer = null
  changed()
})
standalone.addEventListener('change', (e) => {
  installed ||= e.matches
  changed()
})

const way = (): InstallWay => {
  if (installed) return null
  if (offer) return 'dialog'
  if (ios) return 'ios'
  if (macSafari) return 'mac'
  return firefoxAndroid || declined ? 'menu' : null
}

export const useInstallWay = () =>
  useSyncExternalStore((cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }, way)

/** Opens the browser's dialog. An offer works once, so after a "no" the steps are shown instead. */
export async function openInstallDialog() {
  const event = offer
  if (!event) return
  await event.prompt()
  const { outcome } = await event.userChoice
  offer = null
  declined = outcome === 'dismissed'
  changed()
}
