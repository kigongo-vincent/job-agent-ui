import {
  ArrowSquareOut,
  CheckCircle,
  CircleNotch,
  CopySimple,
  DownloadSimple,
  MagicWand,
  Sparkle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { env } from "@/config/env";
import { cn } from "@/shared/lib/cn";
import { toast } from "@/shared/lib/toast";
import { Button, CompanyLogo, Segmented, Skeleton, Switch } from "@/shared/ui";
import { keepSentAnswers, markApplied, pipelineKeys, recordOutcome, useFormPage, useSendDraft } from "../api/queries";
import type { Application, FormPageInfo } from "../api/types";
import { autoSends, GRACE, setAutoSend, useAutoSend } from "../model/auto-send";
import { canPlay, onExtension, seesSent } from "../model/extension";
import { playable, playOnly, sentByUser } from "../model/play";
import { forgetForm, formOn } from "../model/sent";
import { closeSite, closeSiteOf, useSiteHost } from "../model/site-store";
import { named, useAutofill, type FillState } from "../model/use-autofill";
import { Companion } from "./companion";
import { ExtensionNotice, ExtensionSetup } from "./extension-setup";
import { FORM_ALLOWS, FORM_SANDBOX, PlayFrame, PlayHelp } from "./play-frame";

/** Mount once (the app shell). Anything can then call openSite(app). */
export function SiteHost() {
  const { app, open, byHand } = useSiteHost();
  useSentForms();
  return (
    <>
      <PlayFrame />
      <PlayHelp />
      <ExtensionNotice />
      <Dialog.Root open={open} onOpenChange={(o) => !o && closeSite()}>
        <Dialog.Portal>
          <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-overlay" />
          {app && <Site key={app.id} app={app} byHand={byHand} />}
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/** Records the forms the user sends themselves, once their site says they arrived. */
function useSentForms() {
  const qc = useQueryClient();
  useEffect(
    () =>
      onExtension((e) => {
        const id = e.at && formOn(e.at.tabId);
        // Nothing the user waits for, so a failure only means being asked again.
        if (id && e.type === "answers" && e.fields)
          keepSentAnswers(id, e.fields).catch(() => undefined);
        if (!id || e.type !== "sent") return;
        forgetForm(id);
        sentByUser(id);
        markApplied(id).then(
          (app) => {
            closeSiteOf(id);
            toast.success(`Sent to ${app.company}`, { body: app.title });
            void qc.invalidateQueries({ queryKey: pipelineKeys.all });
            void qc.invalidateQueries({ queryKey: ["home"] });
          },
          (error: Error) =>
            toast.error("It was sent, but Njia couldn’t save that", {
              body: `${error.message} Press I’ve applied on it.`,
            }),
        );
      }),
    [qc],
  );
}

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** Their form beside your answers when their site allows it, or else a small window that opens it in a tab. */
function Site({ app, byHand }: { app: Application; byHand: boolean }) {
  const { data, error, isPending } = useFormPage(app.id);
  const { on, state, open, settle, fill, loaded } = useAutofill(app.id, !!data?.fillable);
  const [tab, setTab] = useState<"form" | "answers">("form");
  const [opened, setOpened] = useState(false);
  // Njia asks for what's missing without being told to, until the user closes it.
  const asking = open ? `${open.at.tabId} ${open.at.url} ${open.missing.join()}` : "";
  const [help, setHelp] = useState({ asking: "", shown: false });
  const helping = help.asking === asking ? help.shown : !!open && open.missing.length > 0;
  const setHelping = (shown: boolean) => setHelp({ asking, shown });
  const [landed, setLanded] = useState(false);
  const [setup, setSetup] = useState(false);
  const framed = !!data?.framed && !data.maybeSent;

  // Answering a question with help changes what's left, but isn't news.
  const told = state.step === "done" ? state.wrote : state;
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  useEffect(() => {
    tellResult(latest.current);
  }, [told]);

  // The extension announces itself as soon as it's added.
  const adding = setup && on;
  useEffect(() => {
    if (adding)
      toast.success("Extension added", {
        body: "Njia can fill in this form now.",
      });
  }, [adding]);

  // Their advert asks for an email, so there's no form to show any more.
  const qc = useQueryClient();
  const emailed = !!data?.emailed;
  useEffect(() => {
    if (!emailed) return;
    closeSite();
    toast.success(`${app.company} wants an email`, {
      body: "Njia has written it. Check it in Applications, then send it.",
    });
    void qc.invalidateQueries({
      queryKey: pipelineKeys.all,
      // This window's own address would no longer be found.
      predicate: (q) => !q.queryKey.includes("form-page"),
    });
  }, [emailed, app.company, qc]);

  // With sending turned on, opening the form is all the user does. Only decided
  // once, so turning it on here never throws away what's already in the form.
  const canSend = on && canPlay() && playable(app) && !!data?.fillable && !data.maybeSent;
  const auto = useAutoSend();
  const decided = useRef(false);
  useEffect(() => {
    if (!data || !on || decided.current) return;
    decided.current = true;
    if (canSend && !byHand && autoSends()) void playOnly(app, qc);
  }, [data, on, canSend, byHand, app, qc]);

  const onFill = () => {
    if (!on) return setSetup(true);
    if (canSend && auto && !byHand && !framed && !opened) return void playOnly(app, qc);
    if (!data || framed || opened) return fill();
    // Nothing to fill until it's open. The extension fills it once it loads.
    setOpened(true);
    window.open(data.url, "_blank", "noopener,noreferrer");
  };

  return (
    <Dialog.Content
      data-form-window
      // A stray click beside the window mustn't lose a half-filled form.
      onInteractOutside={(e) => e.preventDefault()}
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).focus();
      }}
      className={cn(
        "drawer-overlay fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface-1 pt-[env(safe-area-inset-top)] outline-none ring-surface-3 sm:rounded-2xl sm:pt-0 sm:ring-1",
        framed
          ? "sm:inset-4"
          : "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2",
      )}
    >
      <header className="flex shrink-0 items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
        <div className="min-w-0 flex-1">
          <Dialog.Title className="truncate font-semibold text-fg">
            {app.title}
          </Dialog.Title>
          <Dialog.Description className="truncate text-sm text-fg-muted">
            {app.company}
            {data && ` · ${hostOf(data.url)}`}
          </Dialog.Description>
        </div>
        {data && framed && (
          <Button variant="ghost" size="sm" className="max-sm:hidden" asChild>
            <a href={data.url} target="_blank" rel="noreferrer">
              Open in a tab <ArrowSquareOut className="size-4" />
            </a>
          </Button>
        )}
        <Dialog.Close
          aria-label="Close"
          className="-mr-2 grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg max-sm:size-11"
        >
          <X weight="regular" className="size-5" />
        </Dialog.Close>
      </header>

      {error ? (
        <p className="m-4 rounded-lg bg-danger-soft p-4 text-sm text-danger-fg sm:m-6 sm:mt-2">
          {error.message}
        </p>
      ) : isPending || emailed ? (
        <div className="flex-1 space-y-6 px-4 pb-6 sm:px-6">
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl bg-surface-2 p-5 text-sm text-fg-muted"
          >
            <CircleNotch className="size-4 animate-spin" /> Finding their form…
          </p>
          <Skeleton className="h-56 rounded-xl" />
        </div>
      ) : data.maybeSent ? (
        <MaybeSent app={app} url={data.url} />
      ) : framed ? (
        <>
          <div className="px-4 pb-3 lg:hidden">
            <Segmented
              label="Show"
              className="flex w-full"
              value={tab}
              onChange={setTab}
              options={[
                { value: "form", label: "Their form" },
                { value: "answers", label: "Your answers" },
              ]}
            />
          </div>
          {data.advert && state.step === "idle" && (
            <p className="px-4 pb-3 text-sm text-fg-muted sm:px-6">
              This is only the advert. Press Apply on it, and Njia fills in the form that opens.
            </p>
          )}
          {/* The form can be long, so say how filling goes where it's always seen. */}
          {on && state.step !== "idle" && (
            <div
              className={cn("px-4 pb-3 lg:hidden", tab !== "form" && "hidden")}
            >
              <Progress state={state} />
            </div>
          )}
          <div className="flex min-h-0 flex-1 lg:gap-2 lg:px-2">
            {/* Hidden rather than removed, so the form keeps what's in it. */}
            <div
              className={cn(
                "relative min-w-0 flex-1 overflow-hidden lg:rounded-xl",
                tab !== "form" && "max-lg:hidden",
              )}
            >
              <iframe
                title={`${app.company}’s application form`}
                src={data.url}
                onLoad={() => {
                  setLanded(true);
                  loaded();
                }}
                sandbox={FORM_SANDBOX}
                allow={FORM_ALLOWS}
                referrerPolicy="strict-origin-when-cross-origin"
                className="size-full"
              />
              {data.fillable && on && (
                <Working label={!landed ? "Opening their form" : isBusy(state) ? BUSY[state.step] : null} step={isBusy(state) ? state.step : null} />
              )}
            </div>
            <aside
              className={cn(
                "min-h-0 w-full space-y-6 overflow-y-auto overscroll-contain px-4 py-2 lg:w-88",
                tab !== "answers" && "max-lg:hidden",
              )}
            >
              {on && <Progress state={state} />}
              <Answers page={data} />
            </aside>
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6">
          <OpenForm
            page={data}
            opened={opened}
            onOpen={() => setOpened(true)}
            onFill={onFill}
            sends={canSend && auto && !byHand}
          />
          {on && <Progress state={state} />}
          <Answers page={data} wide />
        </div>
      )}

      {canSend && !emailed && (
        <label className="flex shrink-0 items-center gap-4 px-4 pt-3 sm:px-6">
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium text-fg">Send forms once they’re filled in</span>
            <span className="block text-fg-muted">
              {!auto
                ? "Off. You check each one and send it."
                : framed || opened || byHand
                  ? "On from the next form you open. Send this one yourself."
                  : `On. You get ${GRACE} seconds to stop each one.`}
            </span>
          </span>
          <Switch checked={auto} onCheckedChange={setAutoSend} label="Send forms once they’re filled in" />
        </label>
      )}
      {data && !data.maybeSent && !emailed && (
        <Footer
          app={app}
          // In the small window, the card above has this button until the form is open.
          canFill={data.fillable && (framed || opened)}
          ready={framed || opened}
          state={state}
          fill={onFill}
          onHelp={open && open.fields.length > 0 ? () => setHelping(true) : undefined}
        />
      )}
      {/* A new page has new questions, so it starts afresh. */}
      {helping && open && (
        <Companion
          key={asking}
          applicationId={app.id}
          open={open}
          onPlaced={settle}
          onClose={() => setHelping(false)}
        />
      )}
      <ExtensionSetup open={setup && !on} onOpenChange={setSetup} />
    </Dialog.Content>
  );
}

/** Njia pressed send, or was about to, and never saw it confirmed. Only the user can say what came of it. */
function MaybeSent({ app, url }: { app: Application; url: string }) {
  const qc = useQueryClient();
  const again = useMutation({
    mutationFn: () =>
      recordOutcome(app.id, { status: "blocked", reason: "You said it didn’t arrive." }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pipelineKeys.all }),
    onError: (e) => toast.error("Not saved", { body: e.message }),
  });
  const send = useSendDraft();
  const onArrived = () =>
    send.mutate(
      { id: app.id, update: { answers: {}, documents: {}, message: null } },
      {
        onSuccess: closeSite,
        onError: (e) => toast.error("Not saved", { body: e.message }),
      },
    );
  return (
    <div className="space-y-4 px-4 pb-6 sm:px-6">
      <section className="space-y-4 rounded-xl bg-surface-2 p-5">
        <div className="space-y-1">
          <h3 className="font-semibold text-fg">Did this one arrive?</h3>
          <p className="text-sm text-fg-muted">
            {hostOf(url)} didn’t confirm it. Look for an email from them. If nothing
            came, Njia finds the form again.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:flex-col">
          <Button onClick={() => again.mutate()} loading={again.isPending}>
            No, try again
          </Button>
          <Button variant="ghost" onClick={onArrived} loading={send.isPending}>
            Yes, it arrived
          </Button>
        </div>
      </section>
    </div>
  );
}

/** For sites that can't be shown inside Njia: what happens next, and the button that does it. */
function OpenForm({
  page,
  opened,
  onOpen,
  onFill,
  sends,
}: {
  page: FormPageInfo;
  opened: boolean;
  onOpen: () => void;
  onFill: () => void;
  /** Njia also sends it. */
  sends: boolean;
}) {
  const host = hostOf(page.url);
  const [title, text] = !page.fillable
    ? [`Apply on ${host}`, "Njia can’t fill in this site. Copy your answers from below."]
    : page.advert
      ? opened
        ? ["Now press Apply on their page", "Njia fills in the form that opens. Check it, then send it."]
        : [`${host} only has the advert`, "Njia opens it in a new tab. Press Apply there, and Njia fills in the form that opens."]
      : opened
        ? ["Their form is open in another tab", "Njia fills it in once it has loaded. Check it, then send it."]
        : [`${host} opens in a new tab`, sends ? "Njia opens their form, fills it in and sends it." : "Njia opens their form and fills it in. You check it and send it."];
  const link = (label: string, variant: "primary" | "secondary" | "ghost") => (
    <Button
      variant={variant}
      // Lines its words up with the text above.
      className={cn(opened && "sm:-ml-4")}
      asChild
    >
      <a href={page.url} target="_blank" rel="noreferrer" onClick={onOpen}>
        {label} <ArrowSquareOut className="size-4" />
      </a>
    </Button>
  );
  return (
    <section className="space-y-4 rounded-xl bg-surface-2 p-5">
      <div className="space-y-1">
        <h3 className="font-semibold text-fg">{title}</h3>
        <p className="text-sm text-fg-muted">{text}</p>
      </div>
      <div className="flex flex-wrap gap-2 max-sm:flex-col">
        {opened ? (
          link("Open it again", "ghost")
        ) : page.fillable ? (
          <>
            <Button onClick={onFill} leading={<MagicWand />}>
              {page.advert ? "Open the advert" : sends ? "Fill it in and send it" : "Fill it in for me"}
            </Button>
            {link("Only open it", "ghost")}
          </>
        ) : (
          link("Open their site", "primary")
        )}
      </div>
    </section>
  );
}

const BUSY = {
  reading: "Reading their form",
  answering: "Writing your answers",
  filling: "Filling it in",
  drafting: "Answering the rest",
} as const;
const STEPS = Object.keys(BUSY);

const isBusy = (s: FillState): s is { step: keyof typeof BUSY } =>
  s.step in BUSY;

/** What Njia is doing, over the form so it's seen however far down the user is. Phones have it above the form. */
function Working({ label, step }: { label: string | null; step: string | null }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4 max-lg:hidden"
    >
      {label && (
        <p className="flex items-center gap-2.5 rounded-full bg-surface-3 px-5 py-3 text-sm font-medium text-fg ring-1 ring-surface-2">
          <CircleNotch className="size-4.5 animate-spin text-primary-ink" />
          {label}…
          {step && (
            <span className="font-normal text-fg-muted">
              {STEPS.indexOf(step) + 1} of {STEPS.length}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/** Says how filling went, wherever the user is on the page. The side panel keeps the details. */
function tellResult(state: FillState) {
  if (state.step === "stopped")
    return void toast.error("The form isn’t filled in", { body: state.reason, duration: 10_000 });
  if (state.step !== "done") return;
  const { filled, left, wrote, problem } = state;
  const body = [
    problem,
    left.length > 0 && `Still empty: ${named(left)}.`,
    wrote.length > 0 && `Njia suggested ${named(wrote)}, so check ${wrote.length === 1 ? "that" : "those"} first.`,
    !problem && left.length === 0 && wrote.length === 0 && "Check it, then press send on their form.",
  ]
    .filter(Boolean)
    .join(" ");
  const title = filled === 1 ? "1 answer filled in" : `${filled} answers filled in`;
  if (problem || left.length > 0) toast.info(title, { body, duration: 12_000 });
  else toast.success(title, { body, duration: 10_000 });
}

function Progress({ state }: { state: FillState }) {
  if (state.step === "idle") return null;
  if (isBusy(state))
    return (
      <p
        role="status"
        className="flex items-center gap-2 rounded-lg bg-surface-2 p-3 text-sm text-fg"
      >
        <CircleNotch className="size-4 animate-spin" /> {BUSY[state.step]}…
      </p>
    );
  if (state.step === "stopped")
    return (
      <p
        role="status"
        className="rounded-lg bg-warning-soft p-3 text-sm text-warning-fg"
      >
        {state.reason}
      </p>
    );
  if (state.step !== "done") return null;
  return (
    <div
      role="status"
      className={cn(
        "space-y-1.5 rounded-lg p-3 text-sm",
        state.left.length ? "bg-warning-soft" : "bg-success-soft",
      )}
    >
      <p className="font-medium text-fg">
        {state.filled === 1 ? "1 answer" : `${state.filled} answers`} filled in.
        Check them before you send.
      </p>
      {state.wrote.length > 0 && (
        <p className="break-words text-fg-muted">
          Your profile doesn’t say, so Njia suggested these. Check them first: {state.wrote.join(", ")}
        </p>
      )}
      {state.problem && <p className="text-warning-fg">{state.problem}</p>}
      {state.left.length > 0 && (
        <>
          <p className="text-fg-muted">Still empty:</p>
          <ul className="space-y-1">
            {state.left.map((l) => (
              <li key={l} className="flex gap-2 text-warning-fg">
                <WarningCircle className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">{l}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Answers({ page, wide }: { page: FormPageInfo; wide?: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const list = cn("grid gap-1.5", wide && "sm:grid-cols-2");
  const copy = async (label: string, answer: string) => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(label);
    } catch {
      toast.error("Couldn’t copy", { body: "Select the text instead." });
    }
  };
  return (
    <>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-fg">Tap to copy</h3>
        <ul className={list}>
          {page.details.map((d) => (
            <li key={`${d.label} ${d.answer}`} className="flex min-w-0 gap-1.5">
              <button
                type="button"
                onClick={() => void copy(d.label, d.answer)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 text-left transition-colors hover:bg-surface-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-fg-muted">
                    {d.label}
                  </span>
                  <span className="line-clamp-2 break-words text-sm text-fg">
                    {d.answer}
                  </span>
                </span>
                {copied === d.label ? (
                  <CheckCircle
                    aria-label="Copied"
                    className="size-4.5 shrink-0 text-success"
                  />
                ) : (
                  <CopySimple
                    aria-hidden
                    className="size-4.5 shrink-0 text-fg-muted"
                  />
                )}
              </button>
              {/^https?:\/\//.test(d.answer) && (
                <a
                  href={d.answer}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${d.label}`}
                  className="grid w-11 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg"
                >
                  <ArrowSquareOut className="size-4.5" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      {page.files.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-fg">Files to attach</h3>
          <ul className={list}>
            {page.files.map((f) => (
              <li key={f.id} className="min-w-0">
                <a
                  href={`${env.apiBase}/documents/${f.id}/file`}
                  className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5 transition-colors hover:bg-surface-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-fg-muted">
                      {f.label}
                    </span>
                    <span className="block truncate text-sm text-fg">
                      {f.fileName}
                    </span>
                  </span>
                  <DownloadSimple className="size-4.5 shrink-0 text-fg-muted" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Footer({
  app,
  canFill,
  ready,
  state,
  fill,
  onHelp,
}: {
  app: Application;
  canFill: boolean;
  /** Their form has been opened, so sending it is what's left. */
  ready: boolean;
  state: FillState;
  fill: () => void;
  /** Set once there are questions to help with. */
  onHelp?: () => void;
}) {
  const send = useSendDraft();
  const onApplied = () =>
    send.mutate(
      { id: app.id, update: { answers: {}, documents: {}, message: null } },
      {
        onSuccess: () => {
          forgetForm(app.id);
          closeSite();
          toast.success(`Marked as applied to ${app.company}`, {
            body: app.title,
          });
        },
        onError: (e) => toast.error("Not saved", { body: e.message }),
      },
    );
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 px-4 py-3 sm:py-4 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:flex-1 sm:px-6">
      <p className="flex-1 text-xs text-fg-muted max-sm:hidden">
        {state.step === "done" && seesSent()
          ? "Press send on their form. Njia notices when it’s sent."
          : "Press send on their form, then tell Njia."}
      </p>
      {onHelp && (
        <Button variant="ghost" onClick={onHelp} leading={<Sparkle />}>
          Help me answer
        </Button>
      )}
      {canFill && (
        <Button
          variant="secondary"
          onClick={fill}
          loading={isBusy(state)}
          leading={<MagicWand />}
        >
          Fill this page
        </Button>
      )}
      <Button
        variant={ready ? "primary" : "secondary"}
        onClick={onApplied}
        loading={send.isPending}
        leading={<CheckCircle />}
      >
        I’ve applied
      </Button>
    </footer>
  );
}
