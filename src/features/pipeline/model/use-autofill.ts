import { useCallback, useEffect, useRef, useState } from "react";
import { answerForm } from "../api/queries";
import type { FormPage } from "../api/types";
import {
  fillForm,
  onExtension,
  readForm,
  startForm,
  tellForm,
  useExtension,
  type FormAt,
  type PanelStatus,
} from "./extension";

export type FillState =
  | { step: "idle" | "reading" | "answering" | "filling" }
  | {
      step: "done";
      filled: number;
      /** Required, and still empty. */
      left: string[];
      /** How many optional ones are empty too. */
      optional: number;
      /** What Auto drafted, for the user to check. */
      wrote?: string[];
      /** Auto has had its go. */
      tried?: boolean;
      problem?: string;
    }
  | { step: "stopped"; reason: string };

type Field = FormPage["fields"][number];
/** Auto can't choose a file, and never ticks a box that may be left alone. */
const draftable = (f: Field) =>
  !f.value && f.kind !== "file" && (f.required || f.kind !== "tick");

export const canDraft = (s: FillState) =>
  s.step === "done" && !s.tried && s.left.length + s.optional > 0;

const brief = (label: string) =>
  label.length > 50 ? `${label.slice(0, 48).trimEnd()}…` : label;
const named = (labels: string[]) =>
  `${labels.slice(0, 3).map(brief).join(", ")}${labels.length > 3 ? ` and ${labels.length - 3} more` : ""}`;

/** What the panel on the employer's page says. */
function panelOf(s: FillState): PanelStatus {
  if (s.step === "stopped") return { state: "done", text: s.reason };
  if (s.step === "done")
    return {
      state: "done",
      auto: canDraft(s),
      text: [
        s.problem,
        `${s.filled === 1 ? "1 answer" : `${s.filled} answers`} filled in.`,
        s.wrote?.length && `Auto wrote ${named(s.wrote)}, so check ${s.wrote.length === 1 ? "that" : "those"} first.`,
        s.left.length > 0 && `Still empty: ${named(s.left)}.`,
        canDraft(s)
          ? "Press Auto and Njia drafts what’s empty for you to check."
          : "Check it all, then send it.",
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
  const running = useRef(false);
  const alive = useRef(true);
  const latest = useRef(0);
  const done = useRef(new Set<string>());
  const where = useRef<FormAt | undefined>(undefined);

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
        // Many sites draw their form a moment after the page loads.
        let found = await readForm(from);
        for (let n = 0; byItself && !found && n < 3 && !overtaken(); n++) {
          await pause(1200);
          if (!overtaken()) found = await readForm(from);
        }
        if (overtaken()) return;
        tab = found?.at ?? tab;
        where.current = tab;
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
        const { answers, left } = await answerForm(id, found.page);
        if (!alive.current) return;
        show({ step: "filling" });
        const failed = await fillForm(found.at, answers);
        if (!failed)
          return show({
            step: "stopped",
            reason: "The page changed. Try again.",
          });
        const missed = found.page.fields.filter((f) => failed.includes(f.id));
        show({
          step: "done",
          filled: answers.length - failed.length,
          left: [...left, ...missed.filter((f) => f.required).map((f) => f.label)],
          optional: found.page.fields.filter(
            (f) => !f.required && draftable(f) && (failed.includes(f.id) || !answers.some((a) => a.id === f.id)),
          ).length,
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

  /** Drafts the answers that were left with the user, who checks them on the form. */
  const auto = useCallback(async () => {
    if (running.current || state.step !== "done") return;
    const before = state;
    running.current = true;
    let tab = where.current;
    const show = (s: FillState) => {
      if (!alive.current) return;
      setState(s);
      if (tab) tellForm(tab, panelOf(s));
    };
    try {
      show({ step: "answering" });
      const found = await readForm(tab && { tabId: tab.tabId });
      if (!found) return show({ ...before, problem: "The page changed. Try again." });
      tab = found.at;
      const fields = found.page.fields.filter(draftable);
      const { answers } = await answerForm(id, { ...found.page, fields }, true);
      show({ step: "filling" });
      const failed = (await fillForm(found.at, answers)) ?? answers.map((a) => a.id);
      const wrote = fields
        .filter((f) => answers.some((a) => a.id === f.id) && !failed.includes(f.id))
        .map((f) => f.label);
      show({
        step: "done",
        filled: before.filled + wrote.length,
        // The user may have typed some meanwhile; a file is still theirs to add.
        left: found.page.fields
          .filter((f) => f.required && !f.value && !wrote.includes(f.label) && before.left.includes(f.label))
          .map((f) => f.label),
        optional: 0,
        wrote,
        tried: true,
      });
    } catch (e) {
      show({ ...before, problem: e instanceof Error ? e.message : "That didn’t work." });
    } finally {
      running.current = false;
    }
  }, [id, state]);
  // The panel on their page has the same button.
  const onAuto = useRef(auto);
  useEffect(() => void (onAuto.current = auto), [auto]);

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
      if (e.type === "choice" && e.choice === "auto") void onAuto.current();
    });
  }, [on, run]);

  return {
    on,
    state,
    fill: () => void run(false),
    auto: () => void auto(),
    loaded: () => void (on && run(true)),
  };
}
