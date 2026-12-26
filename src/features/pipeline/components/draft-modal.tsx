import {
  ArrowRight,
  ArrowSquareOut,
  CaretDown,
  CheckCircle,
  Circle,
  FileText,
  PaperPlaneTilt,
  Paperclip,
  PencilSimple,
  Question,
  Sparkle,
  WarningCircle,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { AgentLine } from "@/features/agent";
import { useSession } from "@/features/auth";
import {
  DOC_META,
  UploadButton,
  useDocuments,
  type DocumentFile,
} from "@/features/profile";
import { cn } from "@/shared/lib/cn";
import { toast } from "@/shared/lib/toast";
import {
  Avatar,
  Badge,
  Button,
  Chip,
  CompanyLogo,
  Drawer,
  Field,
  Input,
  Menu,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Skeleton,
  Switch,
  Textarea,
} from "@/shared/ui";
import {
  useAutoAnswer,
  useDraft,
  useFillForm,
  useMoveApplication,
  useSaveDraft,
  useSendDraft,
} from "../api/queries";
import type {
  Application,
  CoverLetter,
  Draft,
  DraftUpdate,
} from "../api/types";
import { formBusy, formMaybeSent, formRead } from "../model/form";
import { openSite } from "../model/site-store";
import { CoverLetterPanel } from "./cover-letter-panel";

/** Puts lines into the message, above its sign-off. */
function addTo(message: string, lines: string) {
  const at = message.lastIndexOf("\n\nKind regards");
  return at < 0
    ? `${message.trimEnd()}\n\n${lines}`
    : `${message.slice(0, at)}\n\n${lines}${message.slice(at)}`;
}

const CHANNEL = {
  email: "Sent by email from your Gmail",
  form: "You send it on their form",
  ats: "You send it on their form",
  manual: "Added by you",
} as const;

/**
 * Finish a held application: answer what the agent couldn't, attach the documents the job
 * asks for, check the message, then send. Opened from Applications and from Today.
 */
export function DraftModal({
  app,
  open,
  onOpenChange,
}: {
  app: Application | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const draft = useDraft(open && app ? app.id : null);
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={app ? `Finish your application` : "Draft"}
      description={app ? `${app.title} · ${app.company}` : undefined}
      media={
        app ? (
          <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
        ) : undefined
      }
    >
      {!app ? null : draft.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      ) : draft.isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">
          {draft.error.message}
        </p>
      ) : (
        <Body
          // Reading the employer's form adds questions, so start again from the new draft.
          key={[
            draft.data.applicationId,
            draft.data.form?.status,
            draft.data.questions.length,
            draft.data.documents.length,
          ].join()}
          app={app}
          draft={draft.data}
          onDone={() => onOpenChange(false)}
        />
      )}
    </Drawer>
  );
}

function Body({
  app,
  draft,
  onDone,
}: {
  app: Application;
  draft: Draft;
  onDone: () => void;
}) {
  const docs = useDocuments();
  const byEmail = draft.channel === "email";
  const save = useSaveDraft();
  const send = useSendDraft();
  const move = useMoveApplication();
  const fill = useFillForm();
  const { form } = draft;
  const auto = useAutoAnswer(app.id);
  /** What Auto filled in, until the user changes it. */
  const [suggested, setSuggested] = useState<Record<string, string>>({});
  const [guessed, setGuessed] = useState<string[]>([]);
  const onAuto = (ids: string[]) =>
    auto.mutate(ids, {
      onSuccess: ({ answers: found, guesses, message: extra }) => {
        if (extra) setMessage((now) => addTo(now, extra));
        setGuessed((now) => [...now, ...guesses]);
        // Anything typed meanwhile stays.
        setAnswers((now) => ({
          ...now,
          ...Object.fromEntries(
            Object.entries(found).filter(([id]) => ids.length === 1 || !now[id]?.trim()),
          ),
        }));
        setSuggested((now) => ({ ...now, ...found }));
        const left = ids.filter((id) => !found[id]).length;
        if (left > 0)
          toast(
            ids.length === 1
              ? "This one needs you"
              : `${left} still ${left === 1 ? "needs" : "need"} you`,
            {
              body: "Njia can’t write things like ID numbers, links or referees for you.",
            },
          );
      },
      onError: (e) => toast.error("Couldn’t answer", { body: e.message }),
    });
  // Njia can do this one: it reads the form first, so you see the answers before anything goes.
  const canFill = !!draft.canFill && !formMaybeSent(form);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(draft.questions.map((q) => [q.id, q.answer])),
  );
  const [attached, setAttached] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(draft.documents.map((d) => [d.id, d.docId])),
  );
  const [message, setMessage] = useState(draft.message ?? "");
  // One-off uploads aren't in the library list, so remember their names here.
  const [oneOff, setOneOff] = useState<Record<string, DocumentFile>>(() =>
    draft.coverLetter
      ? { [draft.coverLetter.docId]: letterFile(draft.coverLetter) }
      : {},
  );
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  const library = docs.data?.items ?? [];
  const fileOf = (id: string | null) =>
    id ? (library.find((d) => d.id === id) ?? oneOff[id] ?? null) : null;

  const openQs = draft.questions.filter(
    (q) => q.required && !answers[q.id]?.trim(),
  );
  const blank = draft.questions.filter(
    (q) => !answers[q.id]?.trim(),
  );
  const openDocs = draft.documents.filter((d) => d.required && !attached[d.id]);
  const total =
    draft.questions.filter((q) => q.required).length +
    draft.documents.filter((d) => d.required).length;
  const left = openQs.length + openDocs.length;
  const update: DraftUpdate = {
    answers,
    documents: attached,
    message: draft.channel === "email" ? message : null,
  };

  // Exactly what still blocks sending, in the order it appears below.
  const missing = [
    ...openQs.map((q) => ({
      key: `q-${q.id}`,
      kind: "question" as const,
      label: q.label,
      action: "Answer",
    })),
    ...openDocs.map((d) => ({
      key: `d-${d.id}`,
      kind: "document" as const,
      label: d.label,
      action: "Upload",
    })),
  ];
  const next = missing[0];
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);
  const jumpTo = (key: string) => {
    const el = document.getElementById(`need-${key}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.querySelector<HTMLElement>("input, textarea, button")?.focus({
      preventScroll: true,
    });
    setFlash(key);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 1600);
  };

  const onSave = () =>
    save.mutate(
      { id: app.id, update },
      {
        onSuccess: () => (
          toast.success("Draft saved", {
            body: "Pick it up any time from Applications.",
          }),
          onDone()
        ),
        onError: (e) => toast.error("Couldn’t save", { body: e.message }),
      },
    );
  const onSend = () =>
    send.mutate(
      { id: app.id, update },
      {
        onSuccess: () => {
          onDone();
          toast.success(
            byEmail
              ? `Application to ${app.company} is on its way`
              : `Marked as applied to ${app.company}`,
            {
              body: app.title,
              action: {
                label: "Undo",
                onClick: () =>
                  move.mutate(
                    { id: app.id, stage: "draft" },
                    { onSuccess: () => toast("Moved back to drafts") },
                  ),
              },
            },
          );
        },
        onError: (e) => toast.error("Not sent yet", { body: e.message }),
      },
    );

  const onFill = () =>
    fill.mutate(
      { id: app.id, update },
      {
        onSuccess: () => {
          if (!formRead(form)) return;
          onDone();
          toast.success(`Filling in ${app.company}’s form`, {
            body: "You’ll see here when they have it.",
          });
        },
        onError: (e) => toast.error("Couldn’t start", { body: e.message }),
      },
    );

  // Their form opens inside Njia, with these answers at hand.
  const onSite =
    !!draft.applyUrl &&
    !byEmail &&
    draft.channel !== "manual" &&
    draft.by !== "hand" &&
    draft.by !== "email";
  const onOpenSite = () =>
    save.mutate(
      { id: app.id, update },
      {
        onSuccess: () => (onDone(), openSite(app)),
        onError: (e) => toast.error("Couldn’t save", { body: e.message }),
      },
    );

  if (formBusy(form))
    return (
      <div className="space-y-4">
        <AgentLine applicationId={app.id} />
        <p className="text-sm text-fg-muted">
          {form?.status === "reading"
            ? "Njia is reading their form. Nothing is sent yet."
            : "Njia is filling in their form."}{" "}
          You can close this.
        </p>
      </div>
    );

  return (
    <div className="space-y-7 pb-2">
      {/* Why it stopped */}
      <div
        className={cn(
          "flex gap-3 rounded-lg p-4 text-sm",
          left > 0 || form?.status === "unsure"
            ? "bg-warning-soft"
            : "bg-surface-2",
        )}
      >
        <WarningCircle
          className={cn(
            "mt-0.5 size-5 shrink-0",
            left > 0 || form?.status === "unsure"
              ? "text-warning-fg"
              : "text-fg-muted",
          )}
          weight="regular"
        />
        <div className="space-y-1">
          <p className="font-medium text-fg">
            {formRead(form) && left === 0
              ? "Ready when you are"
              : "Why it’s waiting for you"}
          </p>
          <p className="leading-relaxed text-fg-muted">{draft.reason}</p>
        </div>
      </div>

      {draft.instructions && (
        <div className="space-y-1 rounded-lg bg-surface-2 p-4 text-sm">
          <p className="font-medium text-fg">What they ask for</p>
          <p className="leading-relaxed break-words whitespace-pre-line text-fg-muted">
            {draft.instructions}
          </p>
        </div>
      )}

      {/* What's left: every missing item by name, each one jumps to its field. */}
      <div className="space-y-3 rounded-lg bg-surface-2 p-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-medium text-fg">
            {left === 0
              ? byEmail || (canFill && formRead(form))
                ? "Everything’s ready to send"
                : "Everything’s ready to use"
              : `Still needed before it can go (${left})`}
          </span>
          <span className="tabular-nums text-fg-muted">
            {total - left} of {total} done
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-300",
              left === 0 ? "bg-success" : "bg-primary",
            )}
            style={{
              width: `${total ? ((total - left) / total) * 100 : 100}%`,
            }}
          />
        </div>
        {missing.length > 0 && (
          <ul className="space-y-1">
            {missing.map((m) => (
              <li key={m.key}>
                <button
                  type="button"
                  onClick={() => jumpTo(m.key)}
                  className="group flex w-full items-center gap-3 rounded-md bg-warning-soft px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-3"
                >
                  {m.kind === "question" ? (
                    <Question className="size-4.5 shrink-0 text-warning-fg" />
                  ) : (
                    <FileText className="size-4.5 shrink-0 text-warning-fg" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-fg-muted">
                      {m.kind === "question"
                        ? byEmail
                          ? "Before it goes"
                          : "Question the form asks"
                        : "Document the job asks for"}
                    </span>
                    <span className="block truncate font-medium text-fg">
                      {m.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-xs font-medium text-warning-fg">
                    {m.action}{" "}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {draft.questions.length > 0 && (
        <Group
          title="Questions"
          sub={
            byEmail
              ? "Press Auto and Njia writes them for you to check."
              : draft.questions.some((q) => q.by === "ai")
                ? "Answer what’s missing, and check what AI wrote."
                : "From their form. Your answers are kept for next time."
          }
        >
          {blank.length > 1 && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-fg-muted">
                Let Njia answer all {blank.length}, then check them.
              </p>
              <Button
                size="sm"
                variant="secondary"
                leading={<Sparkle />}
                loading={auto.isPending && auto.variables.length > 1}
                disabled={auto.isPending}
                onClick={() => onAuto(blank.map((q) => q.id))}
              >
                Auto all
              </Button>
            </div>
          )}
          {draft.questions.map((q) => {
            const needed = q.required && !answers[q.id]?.trim();
            return (
              <div
                key={q.id}
                id={`need-q-${q.id}`}
                className={cn(
                  "scroll-mt-24 rounded-lg p-3.5 transition-colors duration-500",
                  needed ? "bg-warning-soft" : "bg-surface-2",
                  flash === `q-${q.id}` && "bg-primary-soft",
                )}
              >
                {needed && (
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-warning-fg">
                    <WarningCircle className="size-3.5" /> Needed to send
                  </p>
                )}
                {!!suggested[q.id] && answers[q.id] === suggested[q.id] && (
                  <Badge className="mb-2">
                    {q.id.startsWith("ask-")
                      ? "Settled by Auto. Check your message below."
                      : guessed.includes(q.id)
                        ? "Auto’s suggestion. Check it’s right for you."
                        : "From your profile and earlier answers. Check it."}
                  </Badge>
                )}
                {q.by === "ai" && answers[q.id] === q.answer && (
                  <Badge className="mb-2">
                    Written by AI from your profile
                  </Badge>
                )}
                <Field
                  label={<Done ok={!!answers[q.id]?.trim()}>{q.label}</Done>}
                  hint={
                    q.hint && (
                      <span className="break-words whitespace-pre-line">
                        {q.hint}
                      </span>
                    )
                  }
                  optional={!q.required}
                >
                  {q.kind === "choice" ? (
                    <div
                      role="radiogroup"
                      aria-label={q.label}
                      className="flex flex-wrap gap-2"
                    >
                      {q.options?.map((o) => (
                        <Chip
                          key={o}
                          selected={answers[q.id] === o}
                          onToggle={() =>
                            setAnswers({
                              ...answers,
                              [q.id]: answers[q.id] === o ? "" : o,
                            })
                          }
                        >
                          {o}
                        </Chip>
                      ))}
                    </div>
                  ) : q.kind === "long" ? (
                    <Textarea
                      value={answers[q.id] ?? ""}
                      onChange={(e) =>
                        setAnswers({ ...answers, [q.id]: e.target.value })
                      }
                      placeholder="Write your answer"
                    />
                  ) : (
                    <Input
                      value={answers[q.id] ?? ""}
                      onChange={(e) =>
                        setAnswers({ ...answers, [q.id]: e.target.value })
                      }
                      placeholder="Your answer"
                    />
                  )}
                </Field>
                {!answers[q.id]?.trim() && (
                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      leading={<Sparkle />}
                      aria-label={`Auto: ${q.label}`}
                      loading={
                        auto.isPending &&
                        auto.variables.length === 1 &&
                        auto.variables[0] === q.id
                      }
                      disabled={auto.isPending}
                      onClick={() => onAuto([q.id])}
                    >
                      Auto
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </Group>
      )}

      {!!form?.filled?.length && (
        <details className="group rounded-lg bg-surface-2 p-4 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-fg [&::-webkit-details-marker]:hidden">
            <span className="flex-1">
              Filled from your profile ({form.filled.length})
            </span>
            <CaretDown className="size-4 text-fg-muted transition-transform group-open:rotate-180" />
          </summary>
          <dl className="mt-3 space-y-2">
            {form.filled.map((f) => (
              <div key={f.label}>
                <dt className="text-xs text-fg-muted">{f.label}</dt>
                <dd className="line-clamp-3 break-words text-fg">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <CoverLetterPanel
        app={app}
        draft={draft}
        onChange={(d) => {
          const letter = d.coverLetter;
          if (letter)
            setOneOff((m) => ({ ...m, [letter.docId]: letterFile(letter) }));
          setAttached((a) => ({
            ...a,
            ...Object.fromEntries(
              d.documents
                .filter((x) => x.kind === "cover_letter")
                .map((x) => [x.id, x.docId]),
            ),
          }));
        }}
      />

      <Group
        title="Documents"
        sub="What the job asks for. Files from your documents are attached automatically."
        aside={
          <label className="flex items-center gap-2 text-xs text-fg-muted">
            Save new uploads to my documents
            <Switch
              label="Save new uploads to my documents"
              checked={saveToLibrary}
              onCheckedChange={setSaveToLibrary}
            />
          </label>
        }
      >
        <ul className="grid gap-2">
          {draft.documents.map((req) => {
            const file = fileOf(attached[req.id] ?? null);
            const Icon = DOC_META[req.kind].icon;
            const choices = library.filter((d) => d.kind === req.kind);
            return (
              <li
                key={req.id}
                id={`need-d-${req.id}`}
                className={cn(
                  "flex scroll-mt-24 flex-wrap items-center max-sm:[&>button]:flex-1 gap-3 rounded-lg px-3.5 py-3 transition-colors duration-500",
                  file || !req.required ? "bg-surface-2" : "bg-warning-soft",
                  flash === `d-${req.id}` && "bg-primary-soft",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg",
                    file
                      ? "bg-success-soft text-success-fg"
                      : req.required
                        ? "bg-surface-1 text-warning-fg"
                        : "bg-surface-3 text-fg-muted",
                  )}
                >
                  {file ? (
                    <CheckCircle className="size-5" weight="regular" />
                  ) : (
                    <Icon className="size-5" weight="regular" />
                  )}
                </span>
                <div className="min-w-0 flex-1 max-sm:basis-[70%]">
                  <p className="flex items-center gap-2 text-sm font-medium text-fg">
                    {req.label}
                    {!req.required && (
                      <span className="text-xs font-normal text-fg-subtle">
                        Optional
                      </span>
                    )}
                  </p>
                  {file ? (
                    <p className="truncate text-xs text-fg-muted">
                      {file.fileName}
                    </p>
                  ) : req.required ? (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-warning-fg">
                      <WarningCircle className="size-3.5" /> Needed to send:
                      upload your {req.label}
                    </p>
                  ) : (
                    <p className="text-xs text-fg-muted">Not attached</p>
                  )}
                </div>
                {file && choices.length > 1 ? (
                  <Menu
                    label={`Choose ${req.label}`}
                    trigger={
                      <Button
                        size="sm"
                        variant="ghost"
                        trailing={<CaretDown className="size-3.5" />}
                      >
                        Change
                      </Button>
                    }
                  >
                    <MenuLabel>
                      Your {DOC_META[req.kind].label.toLowerCase()}
                    </MenuLabel>
                    {choices.map((c) => (
                      <MenuItem
                        key={c.id}
                        icon={
                          attached[req.id] === c.id ? (
                            <CheckCircle />
                          ) : (
                            <FileText />
                          )
                        }
                        onSelect={() =>
                          setAttached({ ...attached, [req.id]: c.id })
                        }
                      >
                        {c.label}
                      </MenuItem>
                    ))}
                    {!req.required && (
                      <>
                        <MenuSeparator />
                        <MenuItem
                          icon={<Circle />}
                          onSelect={() =>
                            setAttached({ ...attached, [req.id]: null })
                          }
                        >
                          Don’t attach
                        </MenuItem>
                      </>
                    )}
                  </Menu>
                ) : file && !req.required ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAttached({ ...attached, [req.id]: null })}
                  >
                    Remove
                  </Button>
                ) : null}
                <UploadButton
                  kind={req.kind}
                  library={saveToLibrary}
                  variant={file ? "ghost" : "primary"}
                  onUploaded={(doc) => {
                    if (!saveToLibrary)
                      setOneOff((m) => ({ ...m, [doc.id]: doc }));
                    setAttached((a) => ({ ...a, [req.id]: doc.id }));
                  }}
                >
                  {file ? "Upload new" : "Upload"}
                </UploadButton>
              </li>
            );
          })}
        </ul>
      </Group>

      {draft.channel === "email" && (
        <Group
          title="Email"
          sub="Exactly what they’ll receive. Click the message to edit it."
        >
          <EmailPreview
            to={draft.to}
            subject={draft.subject}
            message={message}
            onMessage={setMessage}
            attachments={draft.documents.flatMap((d) => {
              const f = fileOf(attached[d.id] ?? null);
              return f ? [{ id: d.id, name: f.fileName, kind: d.kind }] : [];
            })}
            missing={openDocs.map((d) => d.label)}
          />
        </Group>
      )}

      {/* Actions: in the body so they scroll with the form on phones. */}
      <div className="sticky -bottom-8 -mx-5 flex flex-wrap items-center gap-3 bg-surface-1 px-5 py-4 max-sm:bottom-[calc(-1*max(1.25rem,env(safe-area-inset-bottom)))] max-sm:gap-2 max-sm:[&>*]:flex-1 sm:-mx-6 sm:px-6">
        <p className="flex-1 text-xs text-fg-muted max-sm:hidden">
          {byEmail
            ? CHANNEL.email
            : draft.by === "hand"
              ? "You deliver it on paper"
              : draft.by === "email"
                ? "You email it yourself"
                : canFill
                  ? "Njia fills in their form for you"
                  : CHANNEL[draft.channel]}
        </p>
        <Button
          variant="secondary"
          className={cn((canFill || left === 0) && !byEmail && "max-sm:hidden")}
          onClick={onSave}
          loading={save.isPending}
        >
          Save for later
        </Button>
        {canFill && (left === 0 || !formRead(form)) ? (
          <>
            {onSite && (
              <Button
                variant="secondary"
                onClick={onOpenSite}
                loading={save.isPending}
              >
                Open their form
              </Button>
            )}
            <Button
              onClick={onFill}
              loading={fill.isPending}
              leading={<PaperPlaneTilt weight="regular" />}
            >
              {formRead(form)
                ? "Send it for me"
                : form
                  ? "Try again for me"
                  : "Fill it in for me"}
            </Button>
          </>
        ) : left === 0 && !byEmail ? (
          <>
            <Button
              variant={draft.applyUrl ? "secondary" : "primary"}
              onClick={onSend}
              loading={send.isPending}
              leading={<CheckCircle weight="regular" />}
            >
              I’ve applied
            </Button>
            {onSite ? (
              <Button
                onClick={onOpenSite}
                loading={save.isPending}
                trailing={<ArrowRight className="size-4" />}
              >
                Open their form
              </Button>
            ) : (
              draft.applyUrl && (
                <Button asChild>
                  <a href={draft.applyUrl} target="_blank" rel="noreferrer">
                    {draft.by === "hand"
                      ? "See the advert"
                      : draft.by === "email"
                        ? "Get the address"
                        : "Apply on their site"}{" "}
                    <ArrowSquareOut weight="bold" className="size-4" />
                  </a>
                </Button>
              )
            )}
          </>
        ) : left === 0 ? (
          <Button
            onClick={onSend}
            loading={send.isPending}
            leading={<PaperPlaneTilt weight="regular" />}
          >
            Send application
          </Button>
        ) : (
          next && (
            <Button
              variant="secondary"
              onClick={() => jumpTo(next.key)}
              trailing={<ArrowRight className="size-4" />}
            >
              {next.action} “
              {next.label.length > 28
                ? `${next.label.slice(0, 26)}…`
                : next.label}
              ”
            </Button>
          )
        )}
      </div>
    </div>
  );
}

/** The generated letter is a one-off file, so it isn't in the library list. */
function letterFile(letter: CoverLetter): DocumentFile {
  return {
    id: letter.docId,
    kind: "cover_letter",
    label: "Cover letter",
    fileName: letter.fileName,
    mime: "application/pdf",
    sizeBytes: 0,
    uploadedAt: letter.generatedAt,
    autoAttach: false,
  };
}

function Group({
  title,
  sub,
  aside,
  children,
}: {
  title: string;
  sub?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="font-semibold text-fg">{title}</h3>
          {sub && <p className="text-sm text-fg-muted">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Done({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className="flex items-start gap-2">
      {ok ? (
        <CheckCircle
          className="mt-0.5 size-4 shrink-0 text-success"
          weight="fill"
        />
      ) : (
        <Circle
          className="mt-0.5 size-4 shrink-0 text-fg-subtle"
          weight="regular"
        />
      )}
      {children}
    </span>
  );
}

type Attachment = { id: string; name: string; kind: keyof typeof DOC_META };

/** The message as an email client shows it: sender, recipient, subject, body, attachments. The body edits in place. */
function EmailPreview({
  to,
  subject,
  message,
  onMessage,
  attachments,
  missing,
}: {
  to: string | null;
  subject: string | null;
  message: string;
  onMessage: (m: string) => void;
  attachments: Attachment[];
  missing: string[];
}) {
  const { data: session } = useSession();
  const user = session?.user;
  const now = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
  return (
    <article
      aria-label="Email preview"
      className="overflow-hidden rounded-lg bg-surface-2"
    >
      <div className="space-y-4 px-5 pt-5">
        <h4 className="text-lg font-semibold leading-snug text-fg">
          {subject || <span className="text-fg-subtle">(no subject)</span>}
        </h4>
        <div className="flex items-start gap-3">
          <Avatar name={user?.name ?? "You"} src={user?.avatarUrl} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate">
              <span className="font-semibold text-fg">{user?.name}</span>{" "}
              <span className="text-fg-muted">&lt;{user?.email}&gt;</span>
            </p>
            <p className="truncate text-xs text-fg-muted">
              to {to ?? <span className="text-warning-fg">no address yet</span>}
            </p>
          </div>
          <span className="shrink-0 text-xs text-fg-subtle">{now}</span>
        </div>
      </div>

      <label className="group relative mt-4 block cursor-text bg-surface-1 px-5 py-5">
        <span className="sr-only">Email message</span>
        <textarea
          value={message}
          onChange={(e) => onMessage(e.target.value)}
          rows={Math.max(6, message.split("\n").length + 1)}
          className="block w-full resize-none bg-transparent text-[0.9375rem] leading-7 text-fg outline-none"
        />
        <PencilSimple
          aria-hidden
          className="absolute right-4 top-4 size-4 text-fg-subtle opacity-0 transition-opacity group-focus-within:opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100"
        />
      </label>

      <div className="space-y-2.5 bg-surface-1 px-5 pb-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
          <Paperclip className="size-3.5" /> {attachments.length} attachment
          {attachments.length === 1 ? "" : "s"}
        </p>
        <ul className="flex flex-wrap gap-2">
          {attachments.map((a) => {
            const Icon = DOC_META[a.kind].icon;
            return (
              <li
                key={a.id}
                className="flex max-w-64 items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm text-fg"
              >
                <Icon className="size-4.5 shrink-0 text-fg-muted" />
                <span className="truncate">{a.name}</span>
              </li>
            );
          })}
          {missing.map((label) => (
            <li
              key={label}
              className="flex items-center gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-fg"
            >
              <WarningCircle className="size-4.5 shrink-0" />
              {label} missing
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
