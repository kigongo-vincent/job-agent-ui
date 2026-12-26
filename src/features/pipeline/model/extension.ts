import { useSyncExternalStore } from "react";
import type { FieldAnswer, FormPage } from "../api/types";

/**
 * Talks to the Njia browser extension (see /extension), which reads and fills
 * the employer's form in the modal's frame or in a tab opened from it.
 */
export type FormAt = { tabId: number; frameId?: number; url?: string };
export type ExtensionEvent = { type: "ready" | "loaded" | "fill" | "person" | "choice"; at?: FormAt; choice?: "continue" | "skip" };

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

const atLeast = (minorWanted: number, patchWanted: number) => {
  const [major = 0, minor = 0, patch = 0] = (document.documentElement.dataset.njiaExtension ?? "0.0")
    .split(".")
    .map(Number);
  if (major !== 1) return major > 1;
  return minor > minorWanted || (minor === minorWanted && patch >= patchWanted);
};
/** Earlier versions could take another button on an advert for the send button. */
export const canPlay = () => atLeast(2, 1);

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

/** Says the next form is in a frame here, and returns where to look for it. */
export const frameForm = () => ask<{ tabId: number } | null>({ type: "frame" }, 5_000);

/** Opens a form in a window beside Njia. Null if it's a site Njia leaves alone. */
export const showForm = (url: string) =>
  ask<{ tabId: number } | null>({ type: "show", url }, 20_000);

export const closeForm = (at: FormAt) => ask<null>({ type: "close", at }, 5_000);

export const pressNext = (at: FormAt, press: string) =>
  ask<boolean>({ type: "press", at, press }, 20_000);

/** Presses send, once. It waits for the site's answer, and for the user if the site checks they're a person. */
export const sendForm = (at: FormAt, press: string) =>
  ask<
    | { status: "sent" | "unsure" }
    | { status: "blocked"; reason: string; final?: boolean }
    | null
  >({ type: "send", at, press }, 240_000);

/** What kind of page is on screen, for deciding whether the user is needed. */
export type Glimpse = {
  tabId: number;
  /** A whole page checking that a person is there. */
  check: boolean;
  loading: boolean;
  pages: {
    url: string;
    about: string;
    captcha: boolean;
    password: boolean;
    controls: number;
    /** It has a button that sends it or leads on. */
    goes: boolean;
    labels: string[];
    file: boolean;
    /** How many of the fields asked about are still empty. */
    blank: number;
    typing: boolean;
  }[];
};

/** Looks at a tab, and those opened from it, without touching them. Null once they're closed. */
export const watchForm = (at: FormAt, ids: string[] = []) =>
  ask<Glimpse[] | null>({ type: "watch", at, ids }, 30_000);

/** What the panel on the employer's page says. */
export type PanelStatus = {
  state: "working" | "paused" | "done";
  text: string;
  step?: string;
  /** The button that goes on, when Njia is waiting. */
  go?: string;
};
/** Shows it on a tab and those opened from it. Nothing depends on it, so a failure is ignored. */
export const tellForm = (at: FormAt, status: PanelStatus) =>
  void ask({ type: "status", at, status }, 10_000).catch(() => undefined);

export const focusForm = (at: FormAt) =>
  ask<true | null>({ type: "focus", at }, 5_000);
