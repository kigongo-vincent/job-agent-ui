import {
  ArrowSquareOut,
  CheckCircle,
  CircleNotch,
  CopySimple,
  DownloadSimple,
  MagicWand,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import * as Dialog from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { env } from "@/config/env";
import { cn } from "@/shared/lib/cn";
import { toast } from "@/shared/lib/toast";
import { Button, CompanyLogo, Segmented, Skeleton } from "@/shared/ui";
import { useFormPage, useSendDraft } from "../api/queries";
import type { Application, FormPageInfo } from "../api/types";
import { closeSite, useSiteHost } from "../model/site-store";
import { useAutofill, type FillState } from "../model/use-autofill";

/** Mount once (the app shell). Anything can then call openSite(app). */
export function SiteHost() {
  const { app, open } = useSiteHost();
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && closeSite()}>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          // A stray click beside the window mustn't lose a half-filled form.
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className="drawer-overlay fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface-1 pt-[env(safe-area-inset-top)] outline-none ring-surface-3 sm:inset-4 sm:rounded-2xl sm:pt-0 sm:ring-1"
        >
          {app && <Site key={app.id} app={app} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

function Site({ app }: { app: Application }) {
  const { data, error, isPending } = useFormPage(app.id);
  const { on, state, fill, loaded } = useAutofill(app.id, !!data?.fillable);
  const [tab, setTab] = useState<"form" | "answers">("form");
  const [setup, setSetup] = useState(false);
  const opened = useRef(false);
  const onOpen = () => void (opened.current = true);
  const onFill = () => {
    if (on) {
      if (!data || data.framed || opened.current) return fill();
      // Nothing to fill until it's open. The extension fills it once it loads.
      opened.current = true;
      window.open(data.url, "_blank", "noopener,noreferrer");
      return;
    }
    setSetup(true);
    setTab("answers");
  };

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 px-4 py-3 sm:px-5">
        <span className="max-sm:hidden">
          <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
        </span>
        <div className="min-w-0 flex-1">
          <Dialog.Title className="truncate font-semibold text-fg">
            {app.title}
          </Dialog.Title>
          <Dialog.Description className="truncate text-sm text-fg-muted">
            {data ? hostOf(data.url) : app.company}
          </Dialog.Description>
        </div>
        {data && (
          <Button variant="secondary" size="sm" asChild>
            <a
              href={data.url}
              target="_blank"
              rel="noreferrer"
              onClick={onOpen}
            >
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
        <p className="m-4 rounded-md bg-danger-soft p-4 text-sm text-danger-fg sm:m-5">
          {error.message}
        </p>
      ) : (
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
          <div className="flex min-h-0 flex-1">
            {/* Hidden rather than removed, so the form keeps what's in it. */}
            <div
              className={cn(
                "min-w-0 flex-1",
                tab !== "form" && "max-lg:hidden",
              )}
            >
              {isPending ? (
                <p
                  role="status"
                  className="flex size-full items-center justify-center gap-2 p-6 text-sm text-fg-muted"
                >
                  <CircleNotch className="size-4 animate-spin" /> Finding their
                  form…
                </p>
              ) : data.framed ? (
                <iframe
                  title={`${app.company}’s application form`}
                  src={data.url}
                  onLoad={loaded}
                  // Everything a form needs, except leaving Njia's own tab.
                  sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
                  allow="clipboard-write"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="size-full"
                />
              ) : (
                <NotFramed page={data} on={on} onOpen={onOpen} />
              )}
            </div>
            <aside
              className={cn(
                "flex min-h-0 w-full flex-col lg:w-80",
                tab !== "answers" && "max-lg:hidden",
              )}
            >
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
                {on ? <Progress state={state} /> : setup && <Setup />}
                {data ? (
                  <Answers page={data} />
                ) : (
                  <Skeleton className="h-64 rounded-lg" />
                )}
              </div>
            </aside>
          </div>
          <Footer
            app={app}
            canFill={!!data?.fillable}
            state={state}
            fill={onFill}
          />
        </>
      )}
    </>
  );
}

function NotFramed({
  page,
  on,
  onOpen,
}: {
  page: FormPageInfo;
  on: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="grid size-full place-items-center p-6">
      <div className="max-w-sm space-y-4 text-center">
        <p className="font-semibold text-fg">
          {page.advert
            ? `${hostOf(page.url)} only has the advert`
            : `${hostOf(page.url)} only opens in its own tab`}
        </p>
        <p className="text-sm text-fg-muted">
          {page.advert
            ? on
              ? "Open it and press Apply there. Njia fills in the form that opens."
              : "Open it, follow what it says, and copy your answers from here."
            : on
            ? "Press Fill this page. Njia opens it in a new tab and fills it in."
            : "Open it, then copy your answers from here, or press Fill this page."}
        </p>
        <Button variant="secondary" asChild>
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            onClick={onOpen}
          >
            {page.advert ? "Open the advert" : "Open their form"}{" "}
            <ArrowSquareOut className="size-4" />
          </a>
        </Button>
      </div>
    </div>
  );
}

/** Browsers only let an extension type into another site's form. */
function Setup() {
  return (
    <section
      role="status"
      className="space-y-3 rounded-lg bg-surface-2 p-3 text-sm text-fg"
    >
      <p className="font-medium">Add the Njia extension to fill forms</p>
      <p className="text-fg-muted">
        You do this once, in Chrome or Edge on a computer.
      </p>
      <Button variant="secondary" size="sm" asChild>
        <a href="/njia-extension.zip" download>
          Download it <DownloadSimple className="size-4" />
        </a>
      </Button>
      <ol className="list-decimal space-y-1 pl-5 text-fg-muted">
        <li>Unzip the file and keep the folder.</li>
        <li>
          Open <span className="select-all text-fg">chrome://extensions</span>{" "}
          and turn on Developer mode.
        </li>
        <li>Choose Load unpacked and pick the folder.</li>
        <li>Come back here and press Fill this page.</li>
      </ol>
    </section>
  );
}

const BUSY = {
  reading: "Reading their form",
  answering: "Writing your answers",
  filling: "Filling it in",
} as const;

const isBusy = (s: FillState): s is { step: keyof typeof BUSY } =>
  s.step in BUSY;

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
      {state.left.length > 0 && (
        <>
          <p className="text-fg-muted">Only you can answer:</p>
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

function Answers({ page }: { page: FormPageInfo }) {
  const [copied, setCopied] = useState<string | null>(null);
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
        <ul className="space-y-1.5">
          {page.details.map((d) => (
            <li key={`${d.label} ${d.answer}`} className="flex gap-1.5">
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
          <ul className="space-y-1.5">
            {page.files.map((f) => (
              <li key={f.id}>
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
  state,
  fill,
}: {
  app: Application;
  canFill: boolean;
  state: FillState;
  fill: () => void;
}) {
  const send = useSendDraft();
  const onApplied = () =>
    send.mutate(
      { id: app.id, update: { answers: {}, documents: {}, message: null } },
      {
        onSuccess: () => {
          closeSite();
          toast.success(`Marked as applied to ${app.company}`, {
            body: app.title,
          });
        },
        onError: (e) => toast.error("Not saved", { body: e.message }),
      },
    );
  return (
    <footer className="flex shrink-0 items-center justify-end gap-3 px-4 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:flex-1 sm:px-5">
      <p className="flex-1 text-xs text-fg-muted max-sm:hidden">
        Press send on their form, then tell Njia.
      </p>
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
        onClick={onApplied}
        loading={send.isPending}
        leading={<CheckCircle />}
      >
        I’ve applied
      </Button>
    </footer>
  );
}
