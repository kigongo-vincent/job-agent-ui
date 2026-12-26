import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowSquareOut,
  Briefcase,
  CalendarBlank,
  CheckCircle,
  Clock,
  CurrencyCircleDollar,
  DownloadSimple,
  EnvelopeSimple,
  FileText,
  Globe,
  MapPin,
  PencilSimple,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useState } from "react";
import { env } from "@/config/env";
import { AgentLine } from "@/features/agent";
import { cn } from "@/shared/lib/cn";
import {
  Grabber,
  sheetBottom,
  sheetClass,
  useSheetDrag,
} from "@/shared/ui/sheet";
import { relativeTime, shortDate } from "@/shared/lib/format";
import { toneText } from "@/shared/lib/tone";
import { Advert, Badge, Button, CompanyLogo, Skeleton } from "@/shared/ui";
import { useApplicationDetail } from "../api/queries";
import {
  STAGES,
  type Application,
  type ApplicationDetail,
  type Stage,
} from "../api/types";
import { formBusy, formRead } from "../model/form";
import { closeDetails, useDetailsHost } from "../model/details-store";
import { openDraft } from "../model/draft-store";
import { openSite } from "../model/site-store";
import { STAGE } from "../model/stage-meta";
import { useAppActions } from "../model/use-app-actions";
import { SendCountdown } from "./send-countdown";

const CHANNEL = {
  email: { label: "By email from your Gmail", icon: <EnvelopeSimple /> },
  form: { label: "On the company’s form", icon: <Globe /> },
  ats: { label: "Through their hiring system", icon: <Globe /> },
  manual: { label: "Added by you", icon: <PencilSimple /> },
} as const;

const PROGRESS: Stage[] = [
  "draft",
  "submitted",
  "responded",
  "interview",
  "offer",
];
const CLOSE_REASONS = ["Rejected", "Withdrawn", "Ghosted", "Declined offer"];

/** Mount once (the app shell). Clicking a board card calls openDetails(app). */
export function DetailsHost() {
  const { app, open } = useDetailsHost();
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && closeDetails()}>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          className={cn(
            "modal-pop fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-surface-1 outline-none max-sm:h-dvh",
            sheetClass,
          )}
        >
          {app && <Details app={app} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Details({ app: card }: { app: Application }) {
  const { handle } = useSheetDrag(closeDetails);
  const { data, isPending } = useApplicationDetail(card.id);
  // Board changes (moves, sends) land in the list first, so prefer the card's stage while the detail refetches.
  const app = data
    ? { ...data, stage: card.stage, detail: card.detail, sendsAt: card.sendsAt }
    : null;
  const stage = STAGE[card.stage];

  return (
    <>
      <header
        {...handle}
        className="relative flex touch-none items-start gap-4 px-5 pt-6 pb-5 sm:touch-auto sm:px-7"
      >
        <Grabber />
        <CompanyLogo name={card.company} src={card.companyLogo} size="lg" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Dialog.Title className="text-xl font-semibold leading-snug text-fg">
            {card.title}
          </Dialog.Title>
          <Dialog.Description className="text-sm text-fg-muted">
            {card.company}
            {data?.job?.location && ` · ${data.job.location}`}
          </Dialog.Description>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge tone={stage.tone}>
              <span className="text-sm">{stage.icon}</span> {stage.label}
            </Badge>
            {card.detail && !card.sendsAt && (
              <Badge
                className="min-w-0 max-w-full shrink"
                tone={card.detail === "Sent from Gmail" ? "success" : "neutral"}
              >
                <span className="truncate" title={card.detail}>{card.detail}</span>
              </Badge>
            )}
            <span className="flex items-center gap-1.5 text-xs text-fg-muted">
              {CHANNEL[card.channel].icon} {CHANNEL[card.channel].label}
            </span>
          </div>
        </div>
        <Dialog.Close
          className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label="Close"
        >
          <X className="size-5" />
        </Dialog.Close>
      </header>

      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-7",
          sheetBottom,
        )}
      >
        {isPending || !app ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
            <div className="min-w-0 space-y-6">
              <AgentLine applicationId={card.id} />
              {card.stage === "submitted" && card.sendsAt && (
                <SendCountdown app={{ ...card, sendsAt: card.sendsAt }} />
              )}
              {card.stage === "draft" && card.channel !== "manual" && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg bg-warning-soft p-3.5">
                  <p className="min-w-0 flex-1 text-sm text-fg">
                    {card.missing > 0
                      ? `Waiting on you: ${card.needs}`
                      : card.channel === "email"
                        ? "Ready to send. Give it a last look."
                        : formBusy(app.form)
                          ? "Njia is on their site now."
                          : formRead(app.form)
                            ? "Every question on their form is answered. Give it a last look."
                            : app.form?.reason ||
                              (app.canFill
                                ? "They take applications on their own site. Njia can fill it in."
                                : "Ready. They only take applications on their own site.")}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => (closeDetails(), openDraft(card))}
                  >
                    {card.missing > 0
                      ? "Finish it"
                      : card.channel === "email" || formRead(app.form)
                        ? "Review and send"
                        : "Open"}
                  </Button>
                </div>
              )}
              <Progress app={app} />
              <Sent app={app} />
              {app.questions.length > 0 && (
                <Section title="Answers">
                  <dl className="space-y-3">
                    {app.questions.map((q) => (
                      <div
                        key={q.label}
                        className="rounded-lg bg-surface-2 px-4 py-3"
                      >
                        <dt className="text-xs text-fg-muted">
                          {q.label}
                          {q.by === "ai" && " · written by AI"}
                        </dt>
                        <dd className="mt-0.5 text-sm whitespace-pre-line text-fg">
                          {q.answer}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Section>
              )}
              {app.coverLetter && (
                <Section
                  title="Cover letter"
                  aside={
                    <a
                      href={`${env.apiBase}/applications/${app.id}/cover-letter/pdf`}
                      download={app.coverLetter.fileName}
                      className="flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
                    >
                      <DownloadSimple className="size-4" /> PDF
                    </a>
                  }
                >
                  <div className="max-h-72 overflow-y-auto rounded-lg bg-surface-2 px-5 py-4 text-sm leading-relaxed whitespace-pre-line text-fg">
                    {app.coverLetter.text}
                  </div>
                </Section>
              )}
            </div>

            <aside className="space-y-6">
              {app.job && <JobFacts job={app.job} />}
              <Section title="Documents">
                {app.documents.length === 0 ? (
                  <p className="text-sm text-fg-muted">Nothing attached.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {app.documents.map((d) => (
                      <li
                        key={d.label + d.fileName}
                        className="flex items-center gap-2.5 rounded-md bg-surface-2 px-3 py-2"
                      >
                        <FileText className="size-4 shrink-0 text-fg-subtle" />
                        <span className="min-w-0">
                          <span className="block text-xs text-fg-muted">
                            {d.label}
                          </span>
                          <span className="block truncate text-sm text-fg">
                            {d.fileName}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              <Actions app={card} />
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Where it is on the road to an offer, and when each step happened. */
function Progress({ app }: { app: ApplicationDetail }) {
  const reached = new Map(app.timeline.map((m) => [m.stage, m]));
  const closed = app.stage === "closed";
  const upTo = closed
    ? Math.max(-1, ...app.timeline.map((m) => PROGRESS.indexOf(m.stage)))
    : PROGRESS.indexOf(app.stage);
  return (
    <Section title="Progress">
      <ol className="grid grid-cols-5 gap-1.5">
        {PROGRESS.map((s, i) => {
          const at = reached.get(s) ?? (i <= upTo ? { at: null } : undefined);
          const current = s === app.stage;
          return (
            <li key={s} className="space-y-1.5">
              <div
                className={cn(
                  "h-1.5 rounded-full",
                  at ? (current ? "bg-primary" : "bg-success") : "bg-surface-3",
                )}
              />
              <p
                className={cn(
                  "truncate text-xs",
                  at ? "font-medium text-fg" : "text-fg-subtle",
                )}
              >
                {STAGE[s].label}
              </p>
              <p className="truncate text-xs text-fg-subtle">
                {at?.at ? shortDate(at.at) : "—"}
              </p>
            </li>
          );
        })}
      </ol>
      {closed && (
        <p
          className={cn("flex items-center gap-1.5 text-sm", toneText.neutral)}
        >
          {STAGE.closed.icon} Closed{app.detail ? ` · ${app.detail}` : ""}{" "}
          {relativeTime(app.updatedAt)}
        </p>
      )}
    </Section>
  );
}

/** Exactly what went to the employer, or how it was submitted. */
function Sent({ app }: { app: ApplicationDetail }) {
  if (app.email) {
    const e = app.email;
    return (
      <Section
        title={e.sent ? "What they received" : "What they’ll receive"}
        aside={
          e.threadUrl && (
            <a
              href={e.threadUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
            >
              Open in Gmail <ArrowSquareOut className="size-4" />
            </a>
          )
        }
      >
        <div className="overflow-hidden rounded-lg bg-surface-2">
          <div className="space-y-1 px-4 py-3">
            <p className="font-medium text-fg">{e.subject || "(no subject)"}</p>
            <p className="text-xs text-fg-muted">
              to {e.to}
              {e.sent ? (
                <span className="ml-2 inline-flex items-center gap-1 text-success-fg">
                  <CheckCircle className="size-3.5" /> Delivered to Gmail
                </span>
              ) : (
                <span className="ml-2 inline-flex items-center gap-1">
                  <Clock className="size-3.5" /> Not sent yet
                </span>
              )}
            </p>
          </div>
          <p className="max-h-56 overflow-y-auto bg-surface-1/40 px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-fg">
            {e.message}
          </p>
        </div>
      </Section>
    );
  }
  if (app.channel === "manual") return null;
  if (app.form?.status === "sent" || app.form?.status === "unsure")
    return (
      <Section
        title="How you applied"
        aside={
          app.form.pictureId && (
            <a
              href={`${env.apiBase}/applications/${app.id}/form/picture`}
              download
              className="flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
            >
              <DownloadSimple className="size-4" /> Their page
            </a>
          )
        }
      >
        <div className="space-y-3 rounded-lg bg-surface-2 px-4 py-3">
          <p
            className={cn(
              "flex items-start gap-2 text-sm",
              app.form.status === "sent" ? "text-success-fg" : "text-fg",
            )}
          >
            <CheckCircle className="mt-0.5 size-4 shrink-0" />
            {app.form.status === "sent"
              ? "Njia filled in their form, and their site confirmed it."
              : app.form.reason}
          </p>
          {!!app.form.filled?.length && (
            <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {app.form.filled.map((f) => (
                <div key={f.label} className="min-w-0">
                  <dt className="truncate text-xs text-fg-muted">{f.label}</dt>
                  <dd className="line-clamp-2 break-words text-sm text-fg">
                    {f.answer}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Section>
    );
  return (
    <Section title="How you applied">
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-2 px-4 py-3">
        <p className="min-w-0 flex-1 text-sm text-fg-muted">
          {app.stage === "draft"
            ? app.canFill
              ? "On their own web form. Njia can fill it in for you."
              : "You send this one yourself, the way the advert asks. Njia has your answers and files ready."
            : "You sent this one yourself. Njia can’t see it, so replies arrive by email."}
        </p>
        {app.job?.applyUrl && app.stage === "draft" ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => (closeDetails(), openSite(app))}
          >
            Open the form
          </Button>
        ) : app.job?.applyUrl && (
          <Button
            size="sm"
            variant="secondary"
            trailing={<ArrowSquareOut />}
            asChild
          >
            <a href={app.job.applyUrl} target="_blank" rel="noreferrer">
              Open the form
            </a>
          </Button>
        )}
      </div>
    </Section>
  );
}

function JobFacts({ job }: { job: NonNullable<ApplicationDetail["job"]> }) {
  const [more, setMore] = useState(false);
  const facts = [
    { icon: <MapPin />, text: job.location },
    {
      icon: <Briefcase />,
      text:
        job.workMode &&
        job.workMode.charAt(0).toUpperCase() + job.workMode.slice(1),
    },
    { icon: <CurrencyCircleDollar />, text: job.salary },
    {
      icon: <CalendarBlank />,
      text: job.deadline ? `Closes ${shortDate(job.deadline)}` : null,
    },
    {
      icon: <Clock />,
      text: `Posted ${relativeTime(job.postedAt)} · ${job.source}`,
    },
  ].filter((f) => f.text);
  return (
    <Section title="The job">
      <ul className="space-y-2">
        {facts.map((f) => (
          <li
            key={String(f.text)}
            className="flex items-start gap-2.5 text-sm text-fg"
          >
            <span className="mt-0.5 text-fg-subtle">{f.icon}</span>
            {f.text}
          </li>
        ))}
      </ul>
      {job.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {job.skills.slice(0, 8).map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
        </div>
      )}
      {job.summary && (
        <div>
          {more && job.sections.length > 0 ? (
            <Advert sections={job.sections} className="text-sm" />
          ) : (
            <p
              className={cn(
                "text-sm leading-relaxed whitespace-pre-line text-fg-muted",
                !more && "line-clamp-4",
              )}
            >
              {job.summary}
            </p>
          )}
          <button
            type="button"
            className="mt-1 text-sm font-medium text-fg hover:text-primary"
            onClick={() => setMore((m) => !m)}
          >
            {more ? "Show less" : "Read more"}
          </button>
        </div>
      )}
      {job.applyUrl && (
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
        >
          Original posting <ArrowSquareOut className="size-4" />
        </a>
      )}
    </Section>
  );
}

function Actions({ app }: { app: Application }) {
  const { remove, moveTo } = useAppActions();
  return (
    <Section title="Move it">
      <div className="flex flex-wrap gap-1.5">
        {STAGES.filter((s) => s !== "closed").map((s) => (
          <button
            key={s}
            type="button"
            disabled={s === app.stage}
            onClick={() => moveTo(app, s)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              s === app.stage
                ? "bg-primary-soft text-primary-soft-fg"
                : "bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg",
            )}
          >
            <span className={toneText[STAGE[s].tone]}>{STAGE[s].icon}</span>
            {STAGE[s].label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CLOSE_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => moveTo(app, "closed", r)}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              app.stage === "closed" && app.detail === r
                ? "bg-surface-3 text-fg"
                : "bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg",
            )}
          >
            {r}
          </button>
        ))}
      </div>
      <Button
        size="sm"
        variant="ghost"
        leading={<Trash />}
        onClick={() => void remove(app).then((ok) => ok && closeDetails())}
        className="text-danger-fg"
      >
        Delete application
      </Button>
    </Section>
  );
}
