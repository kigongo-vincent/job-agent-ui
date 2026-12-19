import { useSyncExternalStore } from "react";
import type { FieldAnswer, FormPage } from "../api/types";

/**
 * Talks to the Njia browser extension (see /extension), which reads and fills
 * the employer's form in the modal's frame or in a tab opened from it.
 */
export type FormAt = { tabId: number; frameId?: number; url?: string };
export type ExtensionEvent = { type: "ready" | "loaded" | "fill"; at?: FormAt };

type Reply = {
  njia?: string;
  id?: string;
  result?: unknown;
  error?: string;
  event?: ExtensionEvent;
};

const here = () => document.documentElement.dataset.njiaExtension !== undefined;

/** Calls back with the extension's events. Only this window's own messages count, never a frame's. */
export function onExtension(cb: (e: ExtensionEvent) => void) {
  const listen = (e: MessageEvent<Reply>) => {
    if (
      e.source === window &&
      e.origin === location.origin &&
      e.data?.njia === "extension" &&
      e.data.event
    )
      cb(e.data.event);
  };
  window.addEventListener("message", listen);
  return () => window.removeEventListener("message", listen);
}

export const useExtension = () => useSyncExternalStore(onExtension, here);

function ask<T>(message: object, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const done = () => {
      window.clearTimeout(timer);
      window.removeEventListener("message", listen);
    };
    const listen = (e: MessageEvent<Reply>) => {
      if (
        e.source !== window ||
        e.data?.njia !== "extension" ||
        e.data.id !== id
      )
        return;
      done();
      if (e.data.error) reject(new Error(e.data.error));
      else resolve(e.data.result as T);
    };
    const timer = window.setTimeout(() => {
      done();
      reject(new Error("The extension didn’t answer. Refresh this page."));
    }, timeoutMs);
    window.addEventListener("message", listen);
    window.postMessage({ njia: "page", id, ...message }, location.origin);
  });
}

/** A new application: tabs opened for the last one no longer count. */
export const startForm = () => ask<null>({ type: "start" }, 5_000);

/** The form on screen, or null when there isn't one yet. */
export const readForm = (at?: FormAt) =>
  ask<{ at: FormAt; page: FormPage } | null>({ type: "read", at }, 60_000);

/** The IDs of fields that didn't take their answer, or null if the page moved on. */
export const fillForm = (at: FormAt, answers: FieldAnswer[]) =>
  ask<string[] | null>({ type: "fill", at, answers }, 120_000);
