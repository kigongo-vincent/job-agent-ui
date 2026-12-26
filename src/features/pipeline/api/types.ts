import type { AdvertSection, Ease } from "@/shared/ui";
import type { DocKind } from "@/features/profile";

/**
 * Board columns. Each groups several statuses of the full SRS lifecycle (FR-TRK-1):
 * responded = acknowledged, screening or assessment; closed = rejected, withdrawn, ghosted or declined.
 */
export const STAGES = [
  "draft",
  "submitted",
  "responded",
  "interview",
  "offer",
  "closed",
] as const;
export type Stage = (typeof STAGES)[number];

export type StatusSource = "user" | "inbox_ai" | "system";

export type Application = {
  id: string;
  title: string;
  company: string;
  /** Company logo URL; null shows initials. */
  companyLogo: string | null;
  stage: Stage;
  /** Finer status shown on the card, e.g. "Assessment" or "Ghosted". */
  detail: string | null;
  channel: "email" | "form" | "ats" | "manual";
  /** When a queued email application goes out from Gmail; null once it's sent or for other channels. */
  sendsAt?: string | null;
  /** Things still needed before a draft can be sent (answers + documents); only for drafts. */
  missing: number;
  /** Short summary of what's missing, e.g. "2 questions · Transcript, National ID". */
  needs?: string | null;
  /** What sending it takes; only for drafts. */
  ease?: Ease;
  updatedAt: string;
  updatedBy: StatusSource;
};

/** POST /applications: an application made outside the agent (FR-TRK-4). */
export type NewApplication = { title: string; company: string; stage: Stage };

/** A question on the employer's form or email that the agent couldn't answer from your profile. */
export type DraftQuestion = {
  id: string;
  label: string;
  hint?: string;
  kind: "text" | "long" | "choice";
  options?: string[];
  required: boolean;
  answer: string;
  /** 'ai' when AI wrote the answer and you haven't changed it. */
  by?: "ai";
};

/** How far the agent got with the employer's own web form. */
export type FormFill = {
  status:
    | "reading"
    | "needs_you"
    | "ready"
    | "filling"
    | "sending"
    | "sent"
    | "unsure"
    | "blocked"
    | "failed";
  /** Why it stopped. */
  reason?: string;
  url?: string;
  /** What went in from your profile. */
  filled?: { label: string; answer: string }[];
  pictureId?: string;
};

/** A document the job asks for. `docId` points at a file in your documents, or null if missing. */
export type DraftDocument = {
  id: string;
  kind: DocKind;
  label: string;
  required: boolean;
  docId: string | null;
};

/** GET /applications/:id/draft: everything still needed before the agent can send. */
export type Draft = {
  applicationId: string;
  /** One line on why the agent stopped, e.g. "The form asks for a transcript you haven't added." */
  reason: string;
  channel: Application["channel"];
  /** Email applications only. */
  to: string | null;
  subject: string | null;
  message: string | null;
  /** The employer's page, for jobs that can't be emailed. */
  applyUrl?: string | null;
  /** How the employer wants it. 'email' on a job we can't email means their page has the address. */
  by?: "email" | "site" | "hand";
  /** What the advert says about applying. */
  instructions?: string;
  questions: DraftQuestion[];
  documents: DraftDocument[];
  /** The letter Njia wrote for this job; its PDF is attached to the cover letter slot. */
  coverLetter?: CoverLetter;
  form?: FormFill;
  /** The agent can open this employer's form. */
  canFill?: boolean;
};

/** GET /applications/:id/form-page: the employer's page, and what to put in its form. */
export type FormPageInfo = {
  url: string;
  /** Their site lets Njia show it. */
  framed: boolean;
  /** Only a job board's page about the job: no link to a form was found on it. */
  advert: boolean;
  /** The extension may fill it in. */
  fillable: boolean;
  /** Their advert asks for an email, so the application is one now. */
  emailed?: boolean;
  /** It may have been sent already. */
  maybeSent: boolean;
  details: { label: string; answer: string }[];
  files: { id: string; label: string; fileName: string }[];
};

/** One page of a form, as the extension reads it. */
export type FormPage = {
  url: string;
  title: string;
  heading: string;
  fields: { id: string; label: string; kind?: string; value?: string; required?: boolean; options?: string[]; refs?: string[]; max?: number }[];
  next: string;
  submit: string;
  password: boolean;
  /** A visible check that a person is there. */
  captcha?: boolean;
  /** What the form itself says is wrong. */
  problems?: string[];
};

/** What goes into one field; the extension fills it in. */
export type FieldAnswer = { id: string; kind: string; value?: string; ref?: string; loose?: boolean };

export type CoverLetterTone = "warm" | "formal" | "brief";

export type CoverLetter = {
  text: string;
  source: "ai" | "template" | "edited";
  tone: CoverLetterTone;
  docId: string;
  fileName: string;
  generatedAt: string;
};

/** PUT /applications/:id/draft */
export type DraftUpdate = {
  answers: Record<string, string>;
  documents: Record<string, string | null>;
  message: string | null;
};

/** GET /applications/:id — the board card plus its history, what was sent and the job. */
export type ApplicationDetail = Application & {
  createdAt: string;
  timeline: { stage: Stage; label: string; at: string }[];
  job: {
    id: string;
    location: string;
    workMode: string;
    salary: string | null;
    source: string;
    applyUrl: string | null;
    deadline: string | null;
    postedAt: string;
    summary: string;
    sections: AdvertSection[];
    skills: string[];
  } | null;
  email: {
    to: string;
    subject: string;
    message: string;
    sent: boolean;
    threadUrl: string | null;
  } | null;
  questions: { label: string; answer: string; by?: "ai" }[];
  documents: { label: string; kind: string; fileName: string }[];
  coverLetter: CoverLetter | null;
  form?: FormFill | null;
  canFill?: boolean;
};
