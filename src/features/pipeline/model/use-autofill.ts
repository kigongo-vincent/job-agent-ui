import { useCallback, useEffect, useRef, useState } from "react";
import { answerForm } from "../api/queries";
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
  /** `wrote` is what Auto drafted, for the user to check. */
  | { step: "done"; filled: number; left: string[]; wrote?: string[] }
  | { step: "stopped"; reason: string };

/** What the panel on the employer's page says. */
function panelOf(s: FillState): PanelStatus {
  if (s.step === "stopped") return { state: "done", text: s.reason };
  if (s.step === "done")
    return {
      state: "done",
      text: `${s.filled === 1 ? "1 answer" : `${s.filled} answers`} filled in. ${
        s.left.length ? `Still empty: ${s.left.slice(0, 3).join(", ")}${s.left.length > 3 ? "…" : ""}. ` : ""
      }Check them, then send it.`,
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
          left: [...left, ...missed.map((f) => f.label)],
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
      if (!found) return show({ step: "stopped", reason: "The page changed. Try again." });
      tab = found.at;
      const fields = found.page.fields.filter((f) => !f.value && before.left.includes(f.label));
      const { answers } = await answerForm(id, { ...found.page, fields }, true);
      show({ step: "filling" });
      const failed = (await fillForm(found.at, answers)) ?? answers.map((a) => a.id);
      const wrote = fields
        .filter((f) => answers.some((a) => a.id === f.id) && !failed.includes(f.id))
        .map((f) => f.label);
      show({
        step: "done",
        filled: before.filled + wrote.length,
        left: fields.map((f) => f.label).filter((l) => !wrote.includes(l)),
        wrote: [...(before.wrote ?? []), ...wrote],
      });
    } catch (e) {
      show({ step: "stopped", reason: e instanceof Error ? e.message : "That didn’t work." });
    } finally {
      running.current = false;
    }
  }, [id, state]);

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
    fill: () => void run(false),
    auto: () => void auto(),
    loaded: () => void (on && run(true)),
  };
}
