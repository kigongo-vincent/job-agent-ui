import { DeviceMobile, DotsThreeVertical, DownloadSimple, Export, PlusSquare } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { env } from '@/config/env'
import { openInstallDialog, useInstallWay, type InstallWay } from '@/shared/lib/install'
import { Button, type ButtonProps } from './button'
import { Modal } from './modal'

const STEPS: Record<Exclude<InstallWay, 'dialog' | null>, { icon: ReactNode; text: string }[]> = {
  ios: [
    { icon: <Export />, text: 'Tap Share in your browser’s bar' },
    { icon: <PlusSquare />, text: 'Choose Add to Home Screen, then Add' },
  ],
  mac: [
    { icon: <Export />, text: 'Click Share in Safari’s toolbar' },
    { icon: <PlusSquare />, text: 'Choose Add to Dock, then Add' },
  ],
  menu: [
    { icon: <DotsThreeVertical weight="bold" />, text: 'Open your browser’s menu' },
    { icon: <DeviceMobile />, text: 'Choose Install app or Add to Home screen' },
  ],
}

/** "Install app". Shows nothing once the app is installed, or where the browser can't install it. */
export function InstallButton({ variant = 'secondary', label = 'Install app', ...props }: Pick<ButtonProps, 'variant' | 'size' | 'className'> & { label?: string }) {
  const way = useInstallWay()
  const [open, setOpen] = useState(false)
  if (!way) return null

  return (
    <>
      <Button type="button" variant={variant} leading={<DownloadSimple />} onClick={() => (way === 'dialog' ? void openInstallDialog() : setOpen(true))} {...props}>
        {label}
      </Button>
      {way !== 'dialog' && (
        <Modal open={open} onOpenChange={setOpen} title={`Install ${env.appName}`} description="It opens full screen, like any other app.">
          <ol className="space-y-2">
            {STEPS[way].map((s, i) => (
              <li key={s.text} className="flex items-center gap-3 rounded-lg bg-surface-2 p-3 text-sm text-fg">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-3 text-fg-muted [&>svg]:size-5">{s.icon}</span>
                <span>
                  {i + 1}. {s.text}
                </span>
              </li>
            ))}
          </ol>
        </Modal>
      )}
    </>
  )
}
