import { Certificate, File, FileText, Folders, GraduationCap, IdentificationCard, Medal, Notebook, Scroll } from '@phosphor-icons/react'
import type { DocKind } from '../api/types'

type Meta = { label: string; body: string; icon: typeof File; /** Counts toward "profile complete". */ recommended: boolean; multiple: boolean }

export const DOC_META: Record<DocKind, Meta> = {
  cv: { label: 'CV / résumé', body: 'Sent with every application.', icon: FileText, recommended: true, multiple: false },
  cover_letter: { label: 'Cover letter template', body: 'The agent tailors it to each job before sending.', icon: Scroll, recommended: true, multiple: false },
  certificate: { label: 'Academic certificates', body: 'Degree, diploma or A-level certificates.', icon: GraduationCap, recommended: true, multiple: true },
  transcript: { label: 'Academic transcripts', body: 'Often asked for by banks, government and graduate programmes.', icon: Notebook, recommended: true, multiple: true },
  id: { label: 'National ID or passport', body: 'Only attached when a job explicitly asks for it.', icon: IdentificationCard, recommended: true, multiple: false },
  reference: { label: 'Reference letters', body: 'Letters from past managers or lecturers.', icon: Medal, recommended: true, multiple: true },
  professional: { label: 'Professional certificates', body: 'AWS, CPA, CCNA and similar.', icon: Certificate, recommended: false, multiple: true },
  portfolio: { label: 'Portfolio or work samples', body: 'A PDF of projects, designs or writing.', icon: Folders, recommended: false, multiple: true },
  other: { label: 'Other documents', body: 'Anything else employers ask you for.', icon: File, recommended: false, multiple: true },
}

export const ACCEPT = '.pdf,.doc,.docx,.png,.jpg,.jpeg'
export const MAX_BYTES = 10 * 1024 * 1024

/** Returns an error message, or null if the file is fine to upload. */
export function checkFile(f: File): string | null {
  const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
  if (!['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'].includes(ext)) return 'Use a PDF, Word document or image.'
  if (f.size > MAX_BYTES) return 'Files must be 10 MB or smaller.'
  return null
}

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`)
