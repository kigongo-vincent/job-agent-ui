import type { MarketChoice, Profile, SearchProfileDraft } from '@/features/onboarding'

/** Kinds of document the agent can attach. The API matches job requirements to these. */
export const DOC_KINDS = ['cv', 'cover_letter', 'certificate', 'transcript', 'id', 'reference', 'professional', 'portfolio', 'other'] as const
export type DocKind = (typeof DOC_KINDS)[number]

export type DocumentFile = {
  id: string
  kind: DocKind
  /** Shown name, editable. Defaults to the file name. */
  label: string
  fileName: string
  mime: string
  sizeBytes: number
  uploadedAt: string
  /** Attach without asking when a job asks for this kind. */
  autoAttach: boolean
  /** Where the file lives in the user's Google Drive, once imported from or saved to it. */
  driveLink?: string | null
}

/** GET /documents. `demand` = share of your current matches that ask for each kind (0..1). */
export type DocumentsOverview = { items: DocumentFile[]; demand: Partial<Record<DocKind, number>> }

/** POST /documents (multipart): file + kind. `library: false` keeps a one-off upload out of the library. */
export type UploadInput = { file: File; kind: DocKind; library?: boolean }

export type DocumentPatch = Partial<Pick<DocumentFile, 'label' | 'autoAttach' | 'kind'>>

/** What the agent searches for and where. Same shapes onboarding collected. */
/** Answered once, for every employer's form. Whatever is empty is asked each time. */
export type CommonAnswers = {
  preferredName: string
  nationality: string
  /** Where they may work without sponsorship. */
  workCountries: string[]
  noticePeriod: string
  /** A month's pay before tax. */
  salaryAmount: number | null
  salaryCurrency: string
  relocate: '' | 'yes' | 'no'
  travel: '' | 'yes' | 'no'
  gender: '' | 'female' | 'male' | 'nonbinary' | 'private'
  keepPrivate: boolean
  agreePrivacy: boolean
  allEmployers: boolean
}

export type Preferences = { search: SearchProfileDraft; market: MarketChoice }

export type { Profile }
