import { AnimatePresence, motion } from 'motion/react'
import { Button } from '@/shared/ui'

/** Floats at the bottom of the page while there are unsaved edits. */
export function SaveBar({ dirty, saving, onSave, onDiscard }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void }) {
  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.18 }}
          className="sticky bottom-3 z-20 mx-auto flex w-full max-w-xl items-center gap-3 rounded-xl bg-surface-inverse px-4 py-3 text-fg-inverse lg:bottom-6"
          role="region"
          aria-label="Unsaved changes"
        >
          <span className="flex-1 text-sm">
            <span className="max-sm:hidden">You have unsaved changes</span>
            <span className="sm:hidden">Not saved yet</span>
          </span>
          <Button size="sm" variant="ghost" className="text-fg-inverse/80 hover:bg-fg-inverse/10 hover:text-fg-inverse" onClick={onDiscard} disabled={saving}>
            Discard
          </Button>
          <Button size="sm" onClick={onSave} loading={saving}>
            Save<span className="max-sm:hidden"> changes</span>
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
