import { UploadSimple } from '@phosphor-icons/react'
import { useRef, type ReactNode } from 'react'
import { toast } from '@/shared/lib/toast'
import { Button, type ButtonProps } from '@/shared/ui'
import { useUploadDocument } from '../api/queries'
import type { DocKind, DocumentFile } from '../api/types'
import { ACCEPT, checkFile, DOC_META } from '../model/docs'

type Props = Omit<ButtonProps, 'onClick' | 'children'> & {
  kind: DocKind
  /** false: attach to one application only, without adding it to your documents. */
  library?: boolean
  onUploaded?: (doc: DocumentFile) => void
  children?: ReactNode
}

/** A button that opens the file picker, checks the file and uploads it. */
export function UploadButton({ kind, library = true, onUploaded, children = 'Upload', variant = 'secondary', size = 'sm', ...rest }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const upload = useUploadDocument()
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // picking the same file again should still fire
          if (!file) return
          const problem = checkFile(file)
          if (problem) return void toast.error('Can’t use that file', { body: problem })
          upload.mutate(
            { file, kind, library },
            {
              onSuccess: (doc) => {
                toast.success(library ? `Added to ${DOC_META[kind].label.toLowerCase()}` : 'File attached', { body: doc.fileName })
                onUploaded?.(doc)
              },
              onError: (err) => toast.error('Upload failed', { body: err.message }),
            },
          )
        }}
      />
      <Button variant={variant} size={size} leading={<UploadSimple weight="regular" />} loading={upload.isPending} onClick={() => input.current?.click()} {...rest}>
        {children}
      </Button>
    </>
  )
}
