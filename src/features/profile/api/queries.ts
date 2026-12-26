import { type QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/api'
import { profileKeys } from './keys'
import { pickFromDrive } from '../lib/drive-picker'
import type { CommonAnswers, DocKind, DocumentFile, DocumentPatch, DocumentsOverview, Preferences, Profile, UploadInput } from './types'

/** Drafts recount what they're missing when documents change, so applications and Today refresh too. */
const documentsChanged = (qc: QueryClient) =>
  Promise.all(['documents', 'applications', 'home'].map((key) => qc.invalidateQueries({ queryKey: key === 'documents' ? profileKeys.documents() : [key] })))

export const profileQuery = () => queryOptions({ queryKey: profileKeys.details(), queryFn: ({ signal }) => http.get<Profile>('/profile', { signal }) })
export const documentsQuery = () => queryOptions({ queryKey: profileKeys.documents(), queryFn: ({ signal }) => http.get<DocumentsOverview>('/documents', { signal }) })
export const preferencesQuery = () => queryOptions({ queryKey: profileKeys.preferences(), queryFn: ({ signal }) => http.get<Preferences>('/preferences', { signal }) })

export const useProfile = () => useQuery(profileQuery())
export const useDocuments = () => useQuery(documentsQuery())
export const usePreferences = () => useQuery(preferencesQuery())

export function useSaveProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'save'],
    mutationFn: (p: Profile) => http.put<Profile>('/profile', p),
    onSuccess: (p) => qc.setQueryData(profileKeys.details(), p),
  })
}

/** Reads the saved CV again. The result isn't saved: show it for the user to check first. */
export const useReadCv = () => useMutation({ mutationKey: [...profileKeys.all, 'read-cv'], mutationFn: () => http.post<Profile>('/profile/cv-reading', undefined, { timeoutMs: 90_000 }) })

export const useCommonAnswers = () =>
  useQuery({ queryKey: profileKeys.answers(), queryFn: ({ signal }) => http.get<CommonAnswers>('/common-answers', { signal }) })

export function useSaveCommonAnswers() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'save-answers'],
    mutationFn: (a: CommonAnswers) => http.put<CommonAnswers>('/common-answers', a),
    onSuccess: (a) => qc.setQueryData(profileKeys.answers(), a),
  })
}

export function useSavePreferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'save-preferences'],
    mutationFn: (p: Preferences) => http.put<Preferences>('/preferences', p),
    onSuccess: (p) => {
      qc.setQueryData(profileKeys.preferences(), p)
      // New roles or places change what the agent finds.
      void qc.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

export function useUploadDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'upload'],
    mutationFn: ({ file, kind, library = true }: UploadInput) => {
      const form = new FormData()
      form.append('file', file)
      form.append('kind', kind)
      form.append('library', String(library))
      return http.post<DocumentFile>('/documents', form, { timeoutMs: 120_000 })
    },
    onSuccess: () => documentsChanged(qc),
  })
}

/** Optimistic: switches and renames should feel instant. */
export function useUpdateDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'update-doc'],
    mutationFn: ({ id, patch }: { id: string; patch: DocumentPatch }) => http.patch<DocumentFile>(`/documents/${id}`, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: profileKeys.documents() })
      const prev = qc.getQueryData<DocumentsOverview>(profileKeys.documents())
      if (prev) qc.setQueryData<DocumentsOverview>(profileKeys.documents(), { ...prev, items: prev.items.map((d) => (d.id === id ? { ...d, ...patch } : d)) })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(profileKeys.documents(), ctx.prev),
    onSettled: () => documentsChanged(qc),
  })
}

export function useDeleteDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'delete-doc'],
    mutationFn: (id: string) => http.delete<void>(`/documents/${id}`),
    onSuccess: () => documentsChanged(qc),
  })
}

/** Undo for a delete: the API keeps deleted files for a short grace period. */
export function useRestoreDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...profileKeys.all, 'restore-doc'],
    mutationFn: (id: string) => http.post<DocumentFile>(`/documents/${id}/restore`),
    onSuccess: () => documentsChanged(qc),
  })
}

export function useImportFromDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ kind, title }: { kind: DocKind; title: string }) => {
      const fileIds = await pickFromDrive({ title, multiple: true })
      if (!fileIds.length) return []
      return http.post<DocumentFile[]>('/documents/drive', { fileIds, kind }, { timeoutMs: 120_000 })
    },
    onSuccess: () => documentsChanged(qc),
  })
}

export function useSaveToDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => http.post<DocumentFile>(`/documents/${id}/drive`, undefined, { timeoutMs: 120_000 }),
    onSuccess: () => documentsChanged(qc),
  })
}
