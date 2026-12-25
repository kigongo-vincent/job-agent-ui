import { useCallback, useEffect, useRef, useState } from "react";
import { answerForm } from "../api/queries";
import {
  fillForm,
  onExtension,
  readForm,
  startForm,
  useExtension,
  type FormAt,
} from "./extension";

export type FillState =
  | { step: "idle" | "reading" | "answering" | "filling" }
  | { step: "done"; filled: number; left: string[] }
  | { step: "stopped"; reason: string };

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

  const run = useCallback(
    async (byItself: boolean, where?: FormAt) => {
      if (running.current) return;
      // Looking for a form can be overtaken, by the button or by a new page; filling can't.
      const turn = ++latest.current;
      const overtaken = () => turn !== latest.current || !alive.current;
      const show = (s: FillState) => alive.current && setState(s);
      // This may have overtaken the button, which said it was reading.
      const settle = () =>
        setState((s) => (s.step === "reading" ? { step: "idle" } : s));
      try {
        if (!byItself) show({ step: "reading" });
        // Many sites draw their form a moment after the page loads.
        let found = await readForm(where);
        for (let n = 0; byItself && !found && n < 3 && !overtaken(); n++) {
          await pause(1200);
          if (!overtaken()) found = await readForm(where);
        }
        if (overtaken()) return;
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
    loaded: () => void (on && run(true)),
  };
}
