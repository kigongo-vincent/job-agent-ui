import { ArrowSquareOut, DotsThree, FileImage, FilePdf, FileDoc, PencilSimple, Sparkle, Trash, UploadSimple } from '@phosphor-icons/react'
import { useNavigate } from '@tanstack/react-router'
import { useSession } from '@/features/auth'
import { motion } from 'motion/react'
import { useState, type DragEvent } from 'react'
import { cn } from '@/shared/lib/cn'
import { confirm } from '@/shared/lib/confirm'
import { fadeUp } from '@/shared/lib/motion'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, Field, GoogleDriveLogo, Input, Menu, MenuItem, MenuSeparator, Modal, Skeleton, Switch } from '@/shared/ui'
import { useDeleteDocument, useDocuments, useImportFromDrive, useRestoreDocument, useSaveToDrive, useUpdateDocument, useUploadDocument } from '../api/queries'
import { DOC_KINDS, type DocKind, type DocumentFile } from '../api/types'
import { checkFile, DOC_META, formatBytes } from '../model/docs'
import { UploadButton } from './upload-button'

function FileIcon({ mime }: { mime: string }) {
  const cls = 'size-5 shrink-0 text-fg-muted'
  if (mime.includes('pdf')) return <FilePdf className={cls} weight="regular" />
  if (mime.startsWith('image/')) return <FileImage className={cls} weight="regular" />
  return <FileDoc className={cls} weight="regular" />
}
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** Your documents, one row per kind. The agent attaches these when a job asks for them. */
export function DocumentLibrary() {
  const { data, isPending, isError, error } = useDocuments()
  if (isPending) return <Skeleton className="h-96 rounded-xl" />
  if (isError) return <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>

  const recommended = DOC_KINDS.filter((k) => DOC_META[k].recommended)
  const have = recommended.filter((k) => data.items.some((d) => d.kind === k)).length
  const pct = Math.round((have / recommended.length) * 100)

  return (
    <div className="grid gap-4">
      <motion.section variants={fadeUp} className="flex flex-col gap-5 rounded-xl bg-surface-1 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-semibold text-fg">
            {have} of {recommended.length} common documents added
          </h2>
          <p className="text-sm leading-relaxed text-fg-muted">The agent attaches these when a job asks for them. If a job needs something that isn’t here, it keeps the application as a draft and lets you know.</p>
        </div>
        <div className="w-full shrink-0 space-y-1.5 sm:w-56">
          <div className="flex justify-between text-xs">
            <span className="text-fg-muted">Ready for most jobs</span>
            <span className="font-semibold tabular-nums text-fg">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </motion.section>

      <motion.ul variants={fadeUp} className="overflow-hidden rounded-xl bg-surface-1">
        {DOC_KINDS.map((k) => (
          <KindRow key={k} kind={k} docs={data.items.filter((d) => d.kind === k)} demand={data.demand[k]} />
        ))}
      </motion.ul>
    </div>
  )
}

function KindRow({ kind, docs, demand }: { kind: DocKind; docs: DocumentFile[]; demand?: number }) {
  const meta = DOC_META[kind]
  const Icon = meta.icon
  const upload = useUploadDocument()
  const [over, setOver] = useState(false)
  const empty = docs.length === 0

  // Drop a file straight onto the row.
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const file = e.dataTransfer.files[0]
    if (!file) return
    const problem = checkFile(file)
    if (problem) return void toast.error('Can’t use that file', { body: problem })
    upload.mutate({ file, kind }, { onSuccess: (d) => toast.success(`Added to ${meta.label.toLowerCase()}`, { body: d.fileName }), onError: (err) => toast.error('Upload failed', { body: err.message }) })
  }

  return (
    <li
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        // Hairline between rows, inset from the edges (borders are off-limits in this design system).
        'relative p-5 transition-colors before:absolute before:inset-x-5 before:top-0 before:h-px before:bg-surface-3 first:before:hidden sm:px-6 sm:before:inset-x-6',
        over && 'bg-primary-soft/40 ring-2 ring-primary ring-inset',
      )}
    >
      <div className="flex flex-wrap items-start gap-4">
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg', empty ? 'bg-surface-2 text-fg-subtle' : 'bg-primary-soft text-primary-ink')}>
          <Icon className="size-5" weight="regular" />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5 max-sm:basis-[60%]">
          <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
            {meta.label}
            {empty && meta.recommended && <Badge tone="warning">Not added</Badge>}
          </p>
          <p className="text-sm text-fg-muted">{meta.body}</p>
          {demand !== undefined && demand > 0 && <p className="text-xs text-fg-subtle">{demand >= 1 ? 'Asked for by every job' : `Asked for by ${Math.round(demand * 100)}% of your matches`}</p>}
        </div>
        <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
          <FromDrive kind={kind} label={meta.label} />
          <UploadButton kind={kind} variant={empty ? 'primary' : 'secondary'}>
            {empty ? 'Upload' : meta.multiple ? 'Add another' : 'Replace'}
          </UploadButton>
        </div>
      </div>

      {docs.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:ml-14">
          {docs.map((d) => (
            <FileRow key={d.id} doc={d} />
          ))}
        </ul>
      )}
      {over && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm font-medium text-primary-ink">
          <span className="flex items-center gap-2 rounded-full bg-surface-1 px-4 py-2">
            <UploadSimple weight="regular" /> Drop to add to {meta.label.toLowerCase()}
          </span>
        </p>
      )}
    </li>
  )
}

/** Without Drive connected, sends people to Connections first. */
function useDriveConnected() {
  const { data } = useSession()
  const navigate = useNavigate()
  const connected = !!data?.grants.drive
  const askToConnect = () =>
    toast('Connect Google Drive first', {
      body: 'Turn on Drive in Settings → Connections. Njia only sees files you pick.',
      action: { label: 'Open Connections', onClick: () => void navigate({ to: '/settings', search: { tab: 'connections' } }) },
    })
  return { connected, askToConnect }
}

function FromDrive({ kind, label }: { kind: DocKind; label: string }) {
  const drive = useImportFromDrive()
  const { connected, askToConnect } = useDriveConnected()
  const pick = () => {
    if (!connected) return askToConnect()
    drive.mutate(
      { kind, title: `Pick your ${label.toLowerCase()}` },
      {
        onSuccess: (docs) => docs.length > 0 && toast.success(docs.length === 1 ? `Added from Drive` : `Added ${docs.length} files from Drive`, { body: docs.map((d) => d.fileName).join(', ') }),
        onError: (e) => e.message !== 'cancelled' && toast.error('Couldn’t add it from Drive', { body: e.message }),
      },
    )
  }
  return (
    <Button variant="secondary" leading={<GoogleDriveLogo className="size-4" />} loading={drive.isPending} onClick={pick}>
      From Drive
    </Button>
  )
}

function FileRow({ doc }: { doc: DocumentFile }) {
  const saveToDrive = useSaveToDrive()
  const { connected, askToConnect } = useDriveConnected()
  const toDrive = () => {
    if (!connected) return askToConnect()
    saveToDrive.mutate(doc.id, {
      onSuccess: (d) => toast.success('Saved to your Njia folder in Drive', d.driveLink ? { action: { label: 'Open', onClick: () => window.open(d.driveLink!, '_blank', 'noopener') } } : undefined),
      onError: (e) => toast.error('Couldn’t save it to Drive', { body: e.message }),
    })
  }
  const update = useUpdateDocument()
  const del = useDeleteDocument()
  const restore = useRestoreDocument()
  const [renaming, setRenaming] = useState(false)

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${doc.label}”?`,
      body: 'The agent stops attaching it. Applications already sent keep their copy.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    del.mutate(doc.id, { onSuccess: () => toast.success('Document deleted', { action: { label: 'Undo', onClick: () => restore.mutate(doc.id) } }) })
  }

  return (
    <li className="flex items-center gap-3 rounded-lg bg-surface-2 px-3.5 py-2.5 max-sm:pr-1">
      <FileIcon mime={doc.mime} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
          {doc.label}
          {doc.driveLink && <GoogleDriveLogo className="size-3.5 shrink-0" />}
        </p>
        <p className="truncate text-xs text-fg-subtle">
          {doc.fileName} · {formatBytes(doc.sizeBytes)} · Added {date(doc.uploadedAt)}
        </p>
      </div>
      <span className="hidden text-xs text-fg-muted sm:inline">Auto-attach</span>
      <Switch
        label="Attach automatically"
        checked={doc.autoAttach}
        onCheckedChange={(v) => update.mutate({ id: doc.id, patch: { autoAttach: v } }, { onSuccess: () => toast.success(v ? 'The agent will attach it when asked' : 'The agent will ask before using it') })}
      />
      <Menu
        label={`More for ${doc.label}`}
        trigger={
          <Button size="icon" variant="ghost" aria-label={`More for ${doc.label}`}>
            <DotsThree weight="bold" className="size-5" />
          </Button>
        }
      >
        <MenuItem icon={<PencilSimple />} onSelect={() => setRenaming(true)}>
          Rename
        </MenuItem>
        <MenuItem icon={<Sparkle />} onSelect={() => update.mutate({ id: doc.id, patch: { autoAttach: !doc.autoAttach } })}>
          {doc.autoAttach ? 'Ask before attaching' : 'Attach automatically'}
        </MenuItem>
        {doc.driveLink ? (
          <MenuItem icon={<ArrowSquareOut />} onSelect={() => window.open(doc.driveLink!, '_blank', 'noopener')}>
            Open in Google Drive
          </MenuItem>
        ) : (
          <MenuItem icon={<GoogleDriveLogo />} onSelect={toDrive}>
            {saveToDrive.isPending ? 'Saving to Drive…' : 'Save to Google Drive'}
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem icon={<Trash />} danger onSelect={() => void remove()}>
          Delete
        </MenuItem>
      </Menu>
      <RenameModal open={renaming} onOpenChange={setRenaming} doc={doc} onSave={(label) => update.mutate({ id: doc.id, patch: { label } }, { onSuccess: () => toast.success('Renamed') })} />
    </li>
  )
}

function RenameModal({ open, onOpenChange, doc, onSave }: { open: boolean; onOpenChange: (v: boolean) => void; doc: DocumentFile; onSave: (label: string) => void }) {
  const [label, setLabel] = useState(doc.label)
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Rename document" description="Only you see this name. Employers get the original file.">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (!label.trim()) return
          onSave(label.trim())
          onOpenChange(false)
        }}
      >
        <Field label="Name">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} autoFocus />
        </Field>
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={!label.trim()}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}
