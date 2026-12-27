import {
  CheckCircle,
  CircleNotch,
  Clock,
  HandWaving,
  PencilSimple,
  Play,
  Question,
  Sparkle,
  Stop,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Button, CompanyLogo, Modal, Switch } from "@/shared/ui";
import type { Application } from "../api/types";
import { GRACE } from "../model/auto-send";
import { canPlay, useExtension } from "../model/extension";
import {
  clearPlay,
  continuePlay,
  helpPlay,
  hidePlay,
  playable,
  skipPlay,
  startPlay,
  stopPlay,
  usePlay,
  type PlayItem,
} from "../model/play";
import { openSite } from "../model/site-store";
import { ExtensionSetup } from "./extension-setup";

/** Fills in, and sends, every application that's waiting on an employer's form. */
export function PlayApplications({ apps }: { apps: Application[] }) {
  const qc = useQueryClient();
  const { items, running, stopping, frame } = usePlay();
  const installed = useExtension();
  const [open, setOpen] = useState(false);
  const [setup, setSetup] = useState(false);
  const [send, setSend] = useState(true);
  const [auto, setAuto] = useState(true);
  const ready = apps.filter((a) => playable(a, send && auto));
  const unfinished = apps.filter(
    (a) => a.stage === "draft" && a.missing > 0 && a.channel !== "manual" && !ready.includes(a),
  ).length;
  const done = items.filter(
    (i) => !["waiting", "working", "paused"].includes(i.state),
  ).length;
  const paused = items.some((i) => i.state === "paused");
  if (ready.length === 0 && items.length === 0) return null;

  const count = (state: PlayItem["state"]) =>
    items.filter((i) => i.state === state).length;
  const onOpen = () => {
    if (!running && !canPlay()) return setSetup(true);
    hidePlay(false);
    setOpen(true);
  };
  const forms = ready.length === 1 ? "1 form" : `${ready.length} forms`;

  return (
    <>
      <Button
        onClick={onOpen}
        leading={
          paused ? (
            <HandWaving />
          ) : running ? (
            <CircleNotch className="size-4 animate-spin" />
          ) : (
            <Play weight="fill" />
          )
        }
      >
        {paused ? "Needs you" : running ? `${done} of ${items.length}` : `Play${ready.length ? ` ${ready.length}` : ""}`}
      </Button>
      <ExtensionSetup
        update={installed}
        open={setup && !canPlay()}
        onOpenChange={setSetup}
      />
      <Modal
        // The form's own window shows how it's going.
        open={open && !frame}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) clearPlay();
        }}
        title={
          paused
            ? "Over to you for a moment"
            : running
            ? `Playing ${Math.min(done + 1, items.length)} of ${items.length}`
            : items.length
              ? "That’s all of them"
              : "Play your applications"
        }
        description={
          running
            ? "Keep this tab and the other window open. You can close this box."
            : items.length
              ? [
                  count("sent") && `${count("sent")} sent`,
                  count("filled") && `${count("filled")} filled in`,
                  count("unsure") && `${count("unsure")} to check`,
                  count("needs_you") && `${count("needs_you")} need you`,
                  count("waiting") && `${count("waiting")} not started`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : `Njia opens ${forms} one by one and fills them in with your answers. Sites that don’t allow that here open in a window beside this one.`
        }
      >
        <div className="space-y-5">
          <ul className="-mx-2 max-h-80 overflow-y-auto overscroll-contain">
            {(items.length
              ? items
              : ready.map((app): PlayItem => ({ app, state: "waiting" }))
            ).map((i) => (
              <Row
                key={i.app.id}
                item={i}
                started={items.length > 0}
                stopping={stopping}
                onFinish={
                  !running && !i.emailed && (i.state === "needs_you" || i.state === "unsure")
                    ? () => {
                        setOpen(false);
                        clearPlay();
                        openSite(i.app, true);
                      }
                    : undefined
                }
              />
            ))}
          </ul>

          {!running && items.length === 0 && (
            <>
              <label className="flex items-center gap-4 rounded-lg bg-surface-2 p-4">
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-sm font-medium text-fg">
                    Send them too
                  </span>
                  <span className="block text-sm text-fg-muted">
                    {send && auto
                      ? "Sent applications can’t be undone."
                      : send
                      ? "Njia waits for you if a site wants a sign-in, a check or an answer it doesn’t have. Sent applications can’t be undone."
                      : "Njia fills them in and you press send on each one."}
                  </span>
                </span>
                <Switch
                  checked={send}
                  onCheckedChange={setSend}
                  label="Send them too"
                />
              </label>
              {send && (
                <label className="flex items-center gap-4 rounded-lg bg-surface-2 p-4">
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-medium text-fg">
                      Do it all without me
                    </span>
                    <span className="block text-sm text-fg-muted">
                      {auto
                        ? `Njia answers what your profile doesn’t say and sends after ${GRACE} seconds unless you stop it. Forms only you can finish, such as ones that ban AI, are left for the end.`
                        : "Njia waits for you to check any answer it suggests."}
                    </span>
                  </span>
                  <Switch
                    checked={auto}
                    onCheckedChange={setAuto}
                    label="Do it all without me"
                  />
                </label>
              )}
              {unfinished > 0 && (
                <p className="text-sm text-fg-muted">
                  {unfinished === 1
                    ? "1 other draft still needs something from you."
                    : `${unfinished} other drafts still need something from you.`}
                </p>
              )}
            </>
          )}

          <div className="flex justify-end">
            {running ? (
              <Button
                variant="secondary"
                onClick={stopPlay}
                disabled={stopping}
                leading={<Stop weight="fill" />}
              >
                {stopping ? "Stopping after this one" : "Stop after this one"}
              </Button>
            ) : items.length ? (
              <Button
                onClick={() => {
                  setOpen(false);
                  clearPlay();
                }}
              >
                Done
              </Button>
            ) : (
              <Button
                onClick={() => void startPlay(ready, send, qc, auto)}
                leading={<Play weight="fill" />}
              >
                {send ? `Fill in and send ${forms}` : `Fill in ${forms}`}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}

const STATE = {
  waiting: { label: "Waiting", icon: <Clock />, tone: "text-fg-subtle" },
  working: {
    label: "Working on it",
    icon: <CircleNotch className="animate-spin" />,
    tone: "text-primary-ink",
  },
  sent: { label: "Sent", icon: <CheckCircle />, tone: "text-success" },
  filled: { label: "Filled in", icon: <PencilSimple />, tone: "text-success" },
  needs_you: { label: "Needs you", icon: <HandWaving />, tone: "text-warning-fg" },
  paused: { label: "Waiting for you", icon: <HandWaving />, tone: "text-warning-fg" },
  unsure: { label: "Check it", icon: <Question />, tone: "text-warning-fg" },
} as const;

function Row({
  item: { app, state, note, go, help },
  started,
  stopping,
  onFinish,
}: {
  item: PlayItem;
  started: boolean;
  stopping: boolean;
  onFinish?: () => void;
}) {
  const { label, icon, tone } = STATE[state];
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-lg px-2 py-2.5",
        state === "paused" && "bg-warning-soft",
      )}
    >
      <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg">{app.title}</p>
        <p
          className={cn(
            "break-words text-sm",
            state === "paused" ? "text-warning-fg" : "line-clamp-2 text-fg-muted",
          )}
        >
          {note ?? app.company}
        </p>
      </div>
      {onFinish ? (
        <Button size="sm" variant="secondary" onClick={onFinish}>
          {state === "unsure" ? "Check it" : "Finish"}
        </Button>
      ) : (
        started && (
          <span
            role="status"
            aria-label={label}
            title={label}
            className={cn("shrink-0 text-xl", tone)}
          >
            {icon}
          </span>
        )
      )}
      {state === "paused" && !stopping && (
        <div className="flex w-full flex-wrap justify-end gap-2">
          {help && (
            <Button size="sm" variant="ghost" onClick={() => helpPlay(true)} leading={<Sparkle />}>
              Help me answer
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={skipPlay}>
            Skip this one
          </Button>
          <Button size="sm" onClick={continuePlay}>
            {go ?? "Continue"}
          </Button>
        </div>
      )}
    </li>
  );
}
