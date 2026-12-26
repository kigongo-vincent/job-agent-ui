import { useCallback, useEffect, useRef, useState } from "react";
import { answerForm } from "../api/queries";
import type { FormPage } from "../api/types";
import { draftRest, OWN_WORDS } from "./draft-rest";
import { rememberForm } from "./sent";
import {
  fillForm,
  formLanded,
  onExtension,
  readForm,
  startForm,
  tellForm,
  useExtension,
  type FormAt,
  type PanelStatus,
} from "./extension";

/** The questions Njia left on the form or only suggested, and those in words, for the user to get help with. */
export type OpenQuestions = {
  at: FormAt;
  fields: FormPage["fields"];
  /** Their form bans AI. */
  ownWords: boolean;
  /** The ids of those that are required and still empty. Njia asks about them one by one. */
  missing: string[];
  /** The ids of those among them that go in just as the user says, and never to the AI. */
  asSaid: string[];
  /** Required and empty too, but the user must answer these on the form. */
  byHand: string[];
};

export type FillState =
  | { step: "idle" | "reading" | "answering" | "filling" | "drafting" }
  | {
      step: "done";
      filled: number;
      /** Required, and still empty. */
      left: string[];
      /** What the profile didn't settle, so Njia drafted it for the user to check. */
      wrote: string[];
      problem?: string;
    }
  | { step: "stopped"; reason: string };

/**
 * Which of the empty questions Njia can ask about, and which are left on the
 * form. `yours` are the ones the AI has no business with.
 */
export function split(empty: FormPage["fields"], yours: string[]) {
  const asks = (f: FormPage["fields"][number]) => f.kind !== "file" && f.kind !== "password";
  return {
    missing: empty.filter(asks).map((f) => f.id),
    asSaid: empty.filter((f) => asks(f) && yours.includes(f.id)).map((f) => f.id),
    byHand: empty.filter((f) => !asks(f)).map((f) => f.label),
  };
}

const brief = (label: string) =>
  label.length > 50 ? `${label.slice(0, 48).trimEnd()}…` : label;
export const named = (labels: string[]) =>
  `${labels.slice(0, 3).map(brief).join(", ")}${labels.length > 3 ? ` and ${labels.length - 3} more` : ""}`;

/** What the panel on the employer's page says. */
function panelOf(s: FillState): PanelStatus {
  if (s.step === "stopped") return { state: "done", text: s.reason };
  if (s.step === "done")
    return {
      state: "done",
      text: [
        s.problem,
        `${s.filled === 1 ? "1 answer" : `${s.filled} answers`} filled in.`,
        s.wrote.length > 0 && `Njia wrote ${named(s.wrote)}, so check ${s.wrote.length === 1 ? "that" : "those"} first.`,
        s.left.length > 0 && `Still empty: ${named(s.left)}.`,
        "Check it all, then send it.",
      ]
        .filter(Boolean)
        .join(" "),
    };
  return {
    state: "working",
    text:
      s.step === "answering"
        ? "Writing your answers"
        : s.step === "filling"
          ? "Filling it in"
          : s.step === "drafting"
            ? "Answering the rest"
            : "Reading their form",
  };
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Fills the employer's form with the extension: each page once by itself, and
 * again whenever `fill` is called. It never sends the form.
 */
export function useAutofill(id: string, allowed: boolean) {
  const on = useExtension() && allowed;
  const [state, setState] = useState<FillState>({ step: "idle" });
  const [open, setOpen] = useState<OpenQuestions | null>(null);
  const running = useRef(false);
  const alive = useRef(true);
  const latest = useRef(0);
  const done = useRef(new Set<string>());

  const run = useCallback(
    async (byItself: boolean, from?: FormAt) => {
      if (running.current) return;
      // Looking for a form can be overtaken, by the button or by a new page; filling can't.
      const turn = ++latest.current;
      const overtaken = () => turn !== latest.current || !alive.current;
      let tab = from;
      const show = (s: FillState) => {
        if (!alive.current) return;
        setState(s);
        if (tab) tellForm(tab, panelOf(s));
      };
      // This may have overtaken the button, which said it was reading.
      const settle = () =>
        setState((s) => (s.step === "reading" ? { step: "idle" } : s));
      try {
        if (!byItself) show({ step: "reading" });
        // By itself it may only be the same page again, so keep what was said about it.
        else setState((s) => (s.step === "idle" ? { step: "reading" } : s));
        // Many sites draw their form a moment after the page loads.
        let found = await readForm(from);
        for (let n = 0; byItself && !found && n < 3 && !overtaken(); n++) {
          await pause(1200);
          if (!overtaken()) found = await readForm(from);
        }
        if (overtaken()) return;
        tab = found?.at ?? tab;
        if (!found && byItself && tab)
          tellForm(tab, {
            state: "done",
            text: "No form here yet. Press Apply on this page, and Njia fills in the form that opens.",
          });
        if (!found)
          return byItself
            ? settle()
            : show({
                step: "stopped",
                reason: "No form here yet. If you see an Apply button on their page, press it first.",
              });
        const key = `${found.at.tabId} ${found.page.url.split("#")[0]}`;
        if (byItself && done.current.has(key)) return settle();
        done.current.add(key);
        running.current = true;

        show({ step: "answering" });
        const { answers, left, ownWords, yours = [] } = await answerForm(id, found.page);
        if (!alive.current) return;
        show({ step: "filling" });
        const failed = await fillForm(found.at, answers);
        if (!failed)
          return show({
            step: "stopped",
            reason: "The page changed. Try again.",
          });
        rememberForm(found.at, id);
        const filled = new Set(answers.map((a) => a.id).filter((a) => !failed.includes(a)));
        show({ step: "drafting" });
        let problem = ownWords ? OWN_WORDS : undefined;
        const wrote = await draftRest(id, found.at, filled, ownWords).catch((e: unknown) => {
          problem = e instanceof Error ? e.message : "That didn’t work.";
          return [];
        });
        const drafted = new Set(wrote.map((f) => f.id));
        const missed = found.page.fields.filter((f) => f.required && failed.includes(f.id));
        const settled = new Set(wrote.map((f) => f.label));
        const unsure = new Set([...left, ...missed.map((f) => f.label), ...settled]);
        const empty = found.page.fields.filter(
          (f) => f.required && !f.value && !filled.has(f.id) && !drafted.has(f.id),
        );
        if (alive.current)
          setOpen({
            at: found.at,
            fields: found.page.fields.filter(
              (f) => f.kind !== "file" && (f.kind === "long" || unsure.has(f.label) || empty.includes(f)),
            ),
            ownWords: !!ownWords,
            ...split(empty, yours),
          });
        show({
          step: "done",
          filled: filled.size + drafted.size,
          left: [...new Set([...left, ...missed.map((f) => f.label)])].filter((l) => !settled.has(l)),
          wrote: wrote.map((f) => f.label),
          problem,
        });
      } catch (e) {
        if (overtaken()) return;
        show({
          step: "stopped",
          reason: e instanceof Error ? e.message : "That didn’t work.",
        });
      } finally {
        if (turn === latest.current) running.current = false;
      }
    },
    [id],
  );

  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  useEffect(() => {
    if (!on) return;
    startForm().catch(() => undefined);
    // Tabs opened from here report when they've loaded; the frame's own onLoad calls `loaded`.
    return onExtension((e) => {
      if (e.at && (e.type === "loaded" || e.type === "fill")) void run(e.type === "loaded", e.at);
    });
  }, [on, run]);

  return {
    on,
    state,
    open,
    /** The user has answered these with Njia's help. */
    settle: (labels: string[]) =>
      setState((s) =>
        s.step === "done" ? { ...s, left: s.left.filter((l) => !labels.includes(l)) } : s,
      ),
    fill: () => void run(false),
    loaded: () => {
      if (!on) return;
      formLanded();
      void run(true);
    },
  };
}
