import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { http } from "@/lib/api";
import { formBusy } from "../model/form";
import type {
  Application,
  ApplicationDetail,
  CoverLetterTone,
  Draft,
  DraftUpdate,
  FieldAnswer,
  FormPage,
  FormPageInfo,
  NewApplication,
  Stage,
} from "./types";

export const pipelineKeys = {
  all: ["applications"] as const,
  list: () => [...pipelineKeys.all, "list"] as const,
  draft: (id: string) => [...pipelineKeys.all, "draft", id] as const,
  detail: (id: string) => [...pipelineKeys.all, "detail", id] as const,
};

export const applicationsQuery = () =>
  queryOptions({
    queryKey: pipelineKeys.list(),
    queryFn: ({ signal }) =>
      http.get<Application[]>("/applications", { signal }),
    meta: { persist: true },
    // Sends, inbox replies and the agent change stages server-side: show the saved board instantly, but always re-check.
    staleTime: 0,
    // While an email waits in its undo window, check back so the card flips to "Sent from Gmail".
    refetchInterval: (q) =>
      q.state.data?.some((a) => a.sendsAt) ? 15_000 : false,
  });

export const useApplications = () => useQuery(applicationsQuery());

/** Skip the undo window and send a queued email application now. */
export function useSendNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      http.post<Application>(`/applications/${id}/send-now`),
    onSuccess: (app) => {
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) =>
        list?.map((a) => (a.id === app.id ? app : a)),
      );
      window.setTimeout(
        () => void qc.invalidateQueries({ queryKey: pipelineKeys.list() }),
        8_000,
      );
    },
  });
}

export function useMoveApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "move"],
    mutationFn: ({
      id,
      stage,
      detail = null,
    }: {
      id: string;
      stage: Stage;
      detail?: string | null;
    }) => http.patch<Application>(`/applications/${id}`, { stage, detail }),
    // Move the card straight away; roll back if the server refuses.
    onMutate: async ({ id, stage, detail = null }) => {
      await qc.cancelQueries({ queryKey: pipelineKeys.list() });
      const before = qc.getQueryData<Application[]>(pipelineKeys.list());
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) =>
        list?.map((a) =>
          a.id === id
            ? {
                ...a,
                stage,
                detail,
                sendsAt: stage === "draft" ? null : a.sendsAt,
              }
            : a,
        ),
      );
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(pipelineKeys.list(), ctx?.before),
    onSuccess: (app) =>
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) =>
        list?.map((a) => (a.id === app.id ? app : a)),
      ),
  });
}

export function useAddApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "add"],
    mutationFn: (input: NewApplication) =>
      http.post<Application>("/applications", input),
    onSuccess: (app) =>
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) => [
        app,
        ...(list ?? []),
      ]),
  });
}

/** Remove an application. Optimistic; the removed record is returned so a toast can undo it. */
export function useDeleteApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "delete"],
    mutationFn: (app: Application) =>
      http.delete<void>(`/applications/${app.id}`).then(() => app),
    onMutate: async (app) => {
      await qc.cancelQueries({ queryKey: pipelineKeys.list() });
      const before = qc.getQueryData<Application[]>(pipelineKeys.list());
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) =>
        list?.filter((a) => a.id !== app.id),
      );
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(pipelineKeys.list(), ctx?.before),
  });
}

/** Put a deleted application back (undo). */
export function useRestoreApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "restore"],
    mutationFn: (app: Application) =>
      http.post<Application>("/applications", app),
    onSuccess: (app) =>
      qc.setQueryData<Application[]>(pipelineKeys.list(), (list) => [
        app,
        ...(list ?? []).filter((a) => a.id !== app.id),
      ]),
  });
}

/** Settings → Data: clear closed applications, or all of them. */
export function useClearApplications() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "clear"],
    mutationFn: (onlyClosed: boolean) =>
      http.delete<void>("/applications", {
        query: { stage: onlyClosed ? "closed" : undefined },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pipelineKeys.all }),
  });
}

export const useApplicationDetail = (id: string | null) =>
  useQuery({
    queryKey: pipelineKeys.detail(id ?? ""),
    queryFn: ({ signal }) =>
      http.get<ApplicationDetail>(`/applications/${id}`, { signal }),
    enabled: !!id,
    staleTime: 0,
  });

export const draftQuery = (id: string) =>
  queryOptions({
    queryKey: pipelineKeys.draft(id),
    queryFn: ({ signal }) =>
      http.get<Draft>(`/applications/${id}/draft`, { signal }),
    staleTime: 0,
    // The live feed says when the form is done; this catches it if the feed drops.
    refetchInterval: (q) => (formBusy(q.state.data?.form) ? 5_000 : false),
  });
export const useDraft = (id: string | null) =>
  useQuery({ ...draftQuery(id ?? ""), enabled: !!id });

/** Save answers and chosen documents without sending ("Save for later"). */
export function useSaveDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "save-draft"],
    mutationFn: ({ id, update }: { id: string; update: DraftUpdate }) =>
      http.put<Draft>(`/applications/${id}/draft`, update),
    onSuccess: (d) => {
      qc.setQueryData(pipelineKeys.draft(d.applicationId), d);
      void qc.invalidateQueries({ queryKey: pipelineKeys.list() });
      void qc.invalidateQueries({ queryKey: ["home"] });
    },
  });
}

/** Write, rewrite or edit the draft's cover letter; the server typesets the PDF and attaches it. */
function useCoverLetterMutation<V>(fn: (v: V) => Promise<Draft>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (d) => {
      qc.setQueryData(pipelineKeys.draft(d.applicationId), d);
      void qc.invalidateQueries({ queryKey: pipelineKeys.list() });
    },
  });
}
export const useWriteCoverLetter = () =>
  useCoverLetterMutation(
    ({ id, tone }: { id: string; tone: CoverLetterTone }) =>
      http.post<Draft>(`/applications/${id}/cover-letter`, { tone }),
  );
export const useEditCoverLetter = () =>
  useCoverLetterMutation(({ id, text }: { id: string; text: string }) =>
    http.put<Draft>(`/applications/${id}/cover-letter`, { text }),
  );
export const useRemoveCoverLetter = () =>
  useCoverLetterMutation((id: string) =>
    http.delete<Draft>(`/applications/${id}/cover-letter`),
  );

/** Save, then have the agent read the employer's web form, or fill it in and send it once it's been read. */
export function useFillForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "fill-form"],
    mutationFn: ({ id, update }: { id: string; update: DraftUpdate }) =>
      http.post<Application>(`/applications/${id}/form`, update),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: pipelineKeys.all });
      void qc.invalidateQueries({ queryKey: ["home"] });
    },
  });
}

export const formPage = (id: string, signal?: AbortSignal) =>
  http.get<FormPageInfo>(`/applications/${id}/form-page`, {
    signal,
    timeoutMs: 60_000,
  });

/** What became of a form the extension sends: "unsure" right before the click, then the answer. */
export const recordOutcome = (
  id: string,
  outcome: { status: "unsure" | "sent" | "blocked"; reason?: string; url?: string },
) => http.post<Application>(`/applications/${id}/form-outcomes`, outcome);

/** The employer's page for the modal. The server asks their site whether it may be shown there. */
export const useFormPage = (id: string | null) =>
  useQuery({
    queryKey: [...pipelineKeys.all, "form-page", id],
    queryFn: ({ signal }) => formPage(id!, signal),
    enabled: !!id,
    gcTime: 0,
    // A new address would reload the frame and lose what's typed in it.
    staleTime: Infinity,
  });

/** Drafts answers to a draft's questions, for the user to check. Nothing is saved until the draft is.
 * Opening the same draft again doesn't ask the AI again. */
export const useSuggestions = (id: string) => {
  const qc = useQueryClient();
  return (questions: string[]) =>
    qc.fetchQuery({
      queryKey: ["suggestions", id, questions],
      queryFn: () =>
        http.post<{ answers: Record<string, string>; guesses: string[]; message: string }>(
          `/applications/${id}/auto-answers`,
          { questions },
          { timeoutMs: 100_000 },
        ),
      staleTime: 60 * 60_000,
      gcTime: 60 * 60_000,
      retry: false,
    });
};

/** Answers for a page of their form. The linked AI may be asked, so it can take a while.
 * With auto it drafts what the profile doesn't settle. The user must check those.
 * `ownWords` says the form bans AI, so none is used. `yours` are the questions only the user may answer. */
export const answerForm = (id: string, page: FormPage, auto = false, ownWords = false) =>
  http.post<{ answers: FieldAnswer[]; left: string[]; ownWords?: boolean; yours?: string[] }>(
    `/applications/${id}/form-answers`,
    { ...page, auto, ownWords },
    { timeoutMs: 100_000 },
  );

export type AnswerTurn = { by: "user" | "njia"; text: string };
/** Answers the questions left on their form from what the user says. Nothing is saved. */
export const helpAnswer = (
  id: string,
  fields: FormPage["fields"],
  chat: AnswerTurn[],
  ownWords: boolean,
) =>
  http.post<{ reply: string; answers: FieldAnswer[] }>(
    `/applications/${id}/answer-help`,
    { fields, chat, ownWords },
    { timeoutMs: 100_000 },
  );

/** Searches the web for what the user asks about a question. It writes no answer. */
export const lookUp = (id: string, question: string, chat: AnswerTurn[]) =>
  http.post<{ found: string }>(
    `/applications/${id}/lookups`,
    { question, chat },
    { timeoutMs: 100_000 },
  );

/** Keeps what was in their form, so the next one doesn't ask again. */
export const keepSentAnswers = (
  id: string,
  fields: { label: string; kind: string; value: string }[],
  /** Their form bans AI, so the user wrote these. */
  ownWords = false,
) => http.post<void>(`/applications/${id}/sent-answers`, { fields, ownWords });

/** The user sent the form themselves and their site confirmed it, so what Njia still had open no longer matters. */
export async function markApplied(id: string) {
  // The API takes "sent" only after "unsure", which it may already have.
  await recordOutcome(id, { status: "unsure" }).catch(() => undefined);
  return recordOutcome(id, { status: "sent" });
}

/** Save and send. The API checks every required answer and document is there (422 otherwise). */
export function useSendDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: [...pipelineKeys.all, "send-draft"],
    mutationFn: ({ id, update }: { id: string; update: DraftUpdate }) =>
      http.post<Application>(`/applications/${id}/send`, update),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pipelineKeys.all });
      void qc.invalidateQueries({ queryKey: ["home"] });
    },
  });
}
