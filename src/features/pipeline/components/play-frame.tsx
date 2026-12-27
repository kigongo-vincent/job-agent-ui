import * as Dialog from "@radix-ui/react-dialog";
import { CircleNotch, HandWaving, Minus, Sparkle, Stop } from "@phosphor-icons/react";
import { useEffect } from "react";
import { cn } from "@/shared/lib/cn";
import { Button, CompanyLogo } from "@/shared/ui";
import { continuePlay, helpPlay, hidePlay, skipPlay, stopPlay, usePlay } from "../model/play";
import type { OpenQuestions } from "../model/use-autofill";
import { Companion } from "./companion";

/** Everything a form needs, except leaving Njia's own tab. */
export const FORM_SANDBOX =
  "allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals";

/** Without the focus, the lists on a form don't open for Njia. An advert may lead to another site, so any may have it. */
export const FORM_ALLOWS = "clipboard-write; focus-without-user-activation *";

const EDITABLE = "input, textarea, select, [contenteditable=true]";

/** Filling in a form takes the cursor. While it's out of sight, whoever is typing in Njia gets it straight back. */
function useKeepTyping(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const editable = (e: EventTarget | null) =>
      e instanceof HTMLElement && e.matches(EDITABLE) ? e : null;
    let typing = editable(document.activeElement);
    const focused = (e: FocusEvent) => (typing = editable(e.target));
    const pressed = () => (typing = null);
    const lost = () => {
      if (document.activeElement instanceof HTMLIFrameElement) typing?.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", focused);
    document.addEventListener("pointerdown", pressed, true);
    window.addEventListener("blur", lost);
    return () => {
      document.removeEventListener("focusin", focused);
      document.removeEventListener("pointerdown", pressed, true);
      window.removeEventListener("blur", lost);
    };
  }, [on]);
}

function Help({ id, help }: { id: string; help: OpenQuestions }) {
  return (
    <Companion
      // A new page has new questions.
      key={`${help.at.tabId} ${help.at.url} ${help.fields.map((f) => f.id).join()}`}
      applicationId={id}
      open={help}
      onClose={() => helpPlay(false)}
    />
  );
}

/** The same help for a form that's open in a window of its own. */
export function PlayHelp() {
  const { items, frame, helping } = usePlay();
  const item = items.find((i) => i.state === "paused");
  if (frame || !item?.help) return null;
  return (
    <Dialog.Root open={helping} onOpenChange={helpPlay}>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-50 bg-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          // A stray click mustn't lose the chat.
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 outline-none sm:left-auto sm:w-102"
        >
          <Dialog.Title className="sr-only">Help with {item.app.company}’s form</Dialog.Title>
          <Help id={item.app.id} help={item.help} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The form Njia is playing, when their site lets it show here. It lives in the app shell, so moving around Njia doesn't stop it. */
export function PlayFrame() {
  const { items, stopping, frame, hidden, helping } = usePlay();
  useKeepTyping(hidden && !!frame);
  const at = items.findIndex((i) => i.app.id === frame?.id);
  const item = items[at];
  if (!frame || !item) return null;
  const { app, state, note, go, help } = item;
  const paused = state === "paused";
  return (
    // Out of sight it keeps its size, so the form still works.
    <div inert={hidden} className={cn(hidden && "pointer-events-none opacity-0")}>
      <div className="fixed inset-0 z-40 bg-overlay" />
      <section
        aria-label={`Applying to ${app.company}`}
        className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface-1 pt-[env(safe-area-inset-top)] ring-surface-3 sm:inset-4 sm:rounded-2xl sm:pt-0 sm:ring-1"
      >
        <header className="flex shrink-0 items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-semibold text-fg">{app.title}</h2>
            <p className="truncate text-sm text-fg-muted">
              {app.company}
              {items.length > 1 && ` · ${at + 1} of ${items.length}`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Hide"
            title="Hide. Njia carries on."
            onClick={() => hidePlay(true)}
            className="-mr-2 grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg max-sm:size-11"
          >
            <Minus className="size-5" />
          </button>
        </header>
        <iframe
          key={frame.id}
          title={`${app.company}’s application form`}
          src={frame.url}
          sandbox={FORM_SANDBOX}
          allow={FORM_ALLOWS}
          referrerPolicy="strict-origin-when-cross-origin"
          className="min-h-0 w-full flex-1"
        />
        <footer
          className={cn(
            "flex shrink-0 flex-wrap items-center gap-3 px-4 py-3 sm:px-6 sm:py-4 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
            paused && "bg-surface-2",
            // The help covers this side, and its buttons are needed.
            paused && helping && help && "sm:pr-102",
          )}
        >
          <p
            role="status"
            className={cn(
              "flex min-w-48 flex-1 items-center gap-2 text-sm",
              paused ? "font-medium text-fg" : "text-fg-muted",
            )}
          >
            {paused ? (
              <HandWaving className="size-5 shrink-0 text-warning" />
            ) : (
              <CircleNotch className="size-4 shrink-0 animate-spin" />
            )}
            <span className="min-w-0 break-words">{note ?? "Working on it"}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {paused && !stopping ? (
              <>
                {help && (
                  <Button variant="ghost" onClick={() => helpPlay(true)} leading={<Sparkle />}>
                    Help me answer
                  </Button>
                )}
                <Button variant="ghost" onClick={skipPlay}>
                  Skip this one
                </Button>
                <Button onClick={continuePlay}>{go ?? "Continue"}</Button>
              </>
            ) : (
              <Button
                variant="secondary"
                onClick={stopPlay}
                disabled={stopping}
                leading={<Stop weight="fill" />}
              >
                {stopping ? "Stopping after this one" : "Stop after this one"}
              </Button>
            )}
          </div>
        </footer>
        {paused && helping && help && <Help id={app.id} help={help} />}
      </section>
    </div>
  );
}
