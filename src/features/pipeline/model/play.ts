import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { answerForm, formPage, pipelineKeys, recordOutcome } from "../api/queries";
import type { Application, FormPage } from "../api/types";
import {
  closeForm,
  fillForm,
  focusForm,
  frameForm,
  onExtension,
  pressNext,
  readForm,
  sendForm,
  showForm,
  startForm,
  tellForm,
  watchForm,
  type FormAt,
  type Glimpse,
} from "./extension";
import { toast } from "@/shared/lib/toast";
import { autoSends, GRACE } from "./auto-send";
import { closeSite, lockSite, openSite } from "./site-store";
import { draftRest, OWN_WORDS } from "./draft-rest";
import { forgetForm, rememberForm } from "./sent";
import { split, type OpenQuestions } from "./use-autofill";

/**
 * Plays the applications waiting on an employer's form, one at a time: the
 * extension opens each form beside Njia, fills it in and, if asked to, sends it.
 * At anything only the user can do (sign in, press Apply on an advert, pass a
 * check, answer a personal question) it waits, and goes on once that's done.
 */
export type PlayResult = "sent" | "filled" | "needs_you" | "unsure";
export type PlayItem = {
  app: Application;
  state: "waiting" | "working" | "paused" | PlayResult;
  /** What it's doing, or why it stopped. */
  note?: string;
  /** It turned out to be an email, so there's no form to finish. */
  emailed?: boolean;
  /** While paused, what the button that goes on says. */
  go?: string;
  /** The questions on its form that Njia can help the user answer. */
  help?: OpenQuestions;
};
/** What the user can tell a paused play. */
type Choice = "continue" | "skip";
type Play = {
  items: PlayItem[];
  running: boolean;
  stopping: boolean;
  /** The form being filled in inside Njia, if their site allows that. */
  frame: { id: string; url: string } | null;
  /** The user has put that form out of sight. It carries on. */
  hidden: boolean;
  /** The user is getting help with the form it's paused on, so it stays there. */
  helping: boolean;
};

/** Whether this play sends what Njia suggested without waiting for the user. */
let alone = false;
/** With several to do, a form only the user can finish is left for the end. */
const movesOn = () => alone && play.items.length > 1;
let play: Play = { items: [], running: false, stopping: false, frame: null, hidden: false, helping: false };
const subs = new Set<() => void>();
const set = (next: Partial<Play>) => {
  play = { ...play, ...next };
  subs.forEach((f) => f());
};
const update = (id: string, change: Partial<PlayItem>) => {
  set({
    items: play.items.map((i) => (i.app.id === id ? { ...i, ...change } : i)),
  });
  tellPage(id);
};

/** The tab a form is open in, when it isn't inside Njia. */
let beside: FormAt | null = null;
/** Says the same on the employer's own page. */
function tellPage(id: string) {
  const n = play.items.findIndex((i) => i.app.id === id);
  const item = play.items[n];
  if (!beside || !item) return;
  const paused = item.state === "paused";
  tellForm(beside, {
    state: paused ? "paused" : item.state === "working" ? "working" : "done",
    text:
      item.note ??
      (item.state === "sent" ? "Sent. You can close this tab." : "Working on it"),
    step: play.items.length > 1 ? `${n + 1} of ${play.items.length}` : undefined,
    go: paused ? (item.go ?? "Continue") : undefined,
  });
}

export const usePlay = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => play,
  );
/** Finishes the form it's on, or skips it if it's waiting for the user, then stops. */
export const stopPlay = () => {
  set({ stopping: true });
  choose?.("skip");
};
let choose: ((c: Choice) => void) | null = null;
export const hidePlay = (hidden: boolean) => set({ hidden });
export const continuePlay = () => choose?.("continue");
/** Opens or closes the help with a paused form. */
export const helpPlay = (helping: boolean) => set({ helping });
export const skipPlay = () => choose?.("skip");
export const clearPlay = () => !play.running && set({ items: [] });

/** Web forms with nothing missing, or any when Njia answers what's left by itself. Emails go out on their own way. */
export const playable = (a: Application, answersAll = false) =>
  a.stage === "draft" &&
  (answersAll || a.missing === 0) &&
  (a.channel === "form" || a.channel === "ats");

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const wordsOf = (e: unknown) =>
  e instanceof Error ? e.message : "That didn’t work.";

class NeedsYou extends Error {}
/** The user sent it themselves, and their site said it arrived. */
class Went extends Error {}
const went = new Set<string>();
export function sentByUser(id: string) {
  const item = play.items.find((i) => i.app.id === id);
  if (!item) return;
  // One that's under way stops waiting for the user; see waitForUser.
  if (item.state === "working" || item.state === "paused") went.add(id);
  else update(id, { state: "sent", note: undefined });
}

export async function startPlay(
  apps: Application[],
  send: boolean,
  qc: QueryClient,
  byItself = autoSends(),
) {
  if (play.running || apps.length === 0) return;
  alone = send && byItself;
  went.clear();
  closeSite();
  lockSite(true);
  set({
    items: apps.map((app) => ({ app, state: "waiting" })),
    running: true,
    stopping: false,
    hidden: false,
    helping: false,
  });
  const warn = (e: BeforeUnloadEvent) => e.preventDefault();
  window.addEventListener("beforeunload", warn);
  const off = onExtension((e) => {
    if (e.type === "choice" && e.choice) choose?.(e.choice);
    const now = play.items.find((i) => i.state === "working");
    if (e.type === "person" && now)
      update(now.app.id, {
        note: "Their site is checking you’re a person. Pass the check on their page.",
      });
  });
  try {
    await startForm();
    for (const app of apps) {
      if (play.stopping) break;
      beside = null;
      const note = (text: string) => update(app.id, { note: text });
      update(app.id, { state: "working", note: "Finding their form", help: undefined });
      try {
        update(app.id, { note: undefined, ...(await playOne(app, send, note)) });
      } catch (e) {
        update(
          app.id,
          e instanceof Went
            ? { state: "sent", note: undefined }
            : { state: "needs_you", note: wordsOf(e) },
        );
      }
      update(app.id, { help: undefined });
      set({ frame: null });
      void qc.invalidateQueries({ queryKey: pipelineKeys.all });
    }
  } catch (e) {
    set({
      items: play.items.map((i) =>
        i.state === "waiting"
          ? { ...i, state: "needs_you", note: wordsOf(e) }
          : i,
      ),
    });
  } finally {
    off();
    beside = null;
    window.removeEventListener("beforeunload", warn);
    lockSite(false);
    set({ running: false, stopping: false, frame: null });
    void qc.invalidateQueries({ queryKey: ["home"] });
  }
}

/** Fills in and sends one form straight from its window, then says how it went. */
export async function playOnly(app: Application, qc: QueryClient) {
  if (play.running) return;
  await startPlay([app], true, qc);
  const item = play.items.find((i) => i.app.id === app.id);
  clearPlay();
  if (!item) return;
  if (item.state === "sent")
    return toast.success(`Sent to ${app.company}`, { body: app.title });
  toast.info(
    item.state === "unsure" ? `Check if ${app.company} got it` : `${app.company} needs you`,
    {
      body: item.note,
      action: item.emailed
        ? undefined
        : { label: "Open it", onClick: () => openSite(app, true) },
      duration: 15_000,
    },
  );
}

type Found = { at: FormAt; page: FormPage };
const MAX_STEPS = 24;
const PATIENCE = 15 * 60_000;

/**
 * Waits for the user, with the form in front of them. `ready` says when they've
 * done it; the Continue button does too, for what Njia can't see.
 */
async function waitForUser(
  app: Application,
  at: FormAt,
  note: string,
  ready: (seen: Glimpse[]) => boolean,
  ids: string[] = [],
  go?: string,
  stay = false,
) {
  if (movesOn() && !stay) throw new NeedsYou(note);
  update(app.id, { state: "paused", note, go });
  set({ hidden: false });
  let choice: Choice | null = null;
  choose = (c) => (choice = c);
  const chosen = () => choice as Choice | null;
  // The questions are asked here, not on their page.
  if (!play.helping) await focusForm(at).catch(() => undefined);
  try {
    for (const until = Date.now() + PATIENCE; Date.now() < until; ) {
      await pause(1500);
      if (went.has(app.id)) throw new Went();
      if (chosen() === "skip") throw new NeedsYou(`Skipped. ${note}`);
      if (chosen() === "continue") return;
      const seen = await watchForm(at, ids);
      if (!seen) throw new NeedsYou("Their form was closed before it was sent.");
      // An answer from the help may be about to change again.
      if (!play.helping && ready(seen)) return;
    }
  } finally {
    choose = null;
    set({ helping: false });
    update(app.id, { state: "working" });
  }
  throw new NeedsYou(note);
}

/**
 * Goes on by itself after a moment, unless the user skips it. Touching the form
 * stops the clock: they're changing something, so it waits for them instead.
 */
async function countdown(app: Application, at: FormAt, note: string) {
  const start = Date.now();
  const until = start + GRACE * 1000;
  const go = "Go on now";
  const left = () => Math.max(1, Math.ceil((until - Date.now()) / 1000));
  const say = () => `${note} Going on in ${left()} seconds. Change anything on the form to stop that.`;
  update(app.id, { state: "paused", note: say(), go });
  if (!movesOn()) set({ hidden: false });
  let choice: Choice | null = null;
  choose = (c) => (choice = c);
  const chosen = () => choice as Choice | null;
  await focusForm(at).catch(() => undefined);
  let stopped = false;
  try {
    while (!stopped) {
      if (play.helping && !chosen()) break;
      await pause(1000);
      if (went.has(app.id)) throw new Went();
      if (chosen() === "skip") throw new NeedsYou("Skipped before it was sent.");
      if (chosen() === "continue") return;
      const seen = await watchForm(at);
      if (!seen) throw new NeedsYou("Their form was closed before it was sent.");
      const pages = seen.find((g) => g.tabId === at.tabId)?.pages ?? [];
      // An extension that can't tell leaves it to the user.
      stopped = pages.length === 0 || pages.some((p) => p.touched === undefined || p.touched > start);
      // Pressed while the page was being looked at.
      if (chosen()) continue;
      if (!stopped && !play.helping && Date.now() >= until) return;
      if (!stopped) update(app.id, { note: say() });
    }
  } finally {
    choose = null;
    update(app.id, { state: "working" });
  }
  await waitForUser(app, at, `${note} Press Continue when it’s ready.`, () => false, [], undefined, true);
}

const APPLYING =
  /\b(appl(y|ying|ication|icant)|candidate|résumé|resume|cv|curriculum|cover letter|vacancy|position)\b/i;

/** Tells an application form from a sign-in, a search box or a newsletter, as the server does. */
function isForm(p: {
  url: string;
  about: string;
  password: boolean;
  goes: boolean;
  file: boolean;
  labels: string[];
}) {
  if (p.password || !p.goes) return false;
  if (p.file) return true;
  const words = `${p.url} ${p.about} ${p.labels.join(" ")}`.replace(/[/_-]/g, " ");
  return (
    p.labels.length >= 2 &&
    p.labels.some((l) => /name|email/i.test(l)) &&
    APPLYING.test(words)
  );
}
const formIn = (seen: Glimpse[]) =>
  seen.find((g) => !g.check && g.pages.some(isForm));

/** The form, waiting for the user if something is in its way. */
async function reach(app: Application, root: FormAt, advert: boolean): Promise<Found> {
  const loaded = Date.now() + 15_000;
  for (;;) {
    const seen = await watchForm(root);
    if (!seen) throw new NeedsYou("Their page was closed.");
    const form = formIn(seen);
    if (form) {
      const found = await settled(form.tabId);
      if (found) return found;
    }
    const signIn = seen.some((g) => g.pages.some((p) => p.password));
    const check = seen.some((g) => g.check);
    // Give a slow page a moment before calling for the user.
    if (!signIn && !check && !(advert && !seen[0]?.loading) && Date.now() < loaded) {
      await pause(1000);
      continue;
    }
    await waitForUser(
      app,
      { tabId: seen[0]?.tabId ?? root.tabId },
      signIn
        ? "Sign in on their page and open the form. Njia goes on from there."
        : check
          ? "Pass their security check. Njia goes on from there."
          : advert
            ? "Press Apply on their page, and sign in if they ask. Njia goes on when the form opens."
            : "Open the application form on their page. Njia goes on from there.",
      // The kind of obstacle may change: a check, then an advert, then a sign-in.
      (now) =>
        !!formIn(now) ||
        now.some((g) => g.pages.some((p) => p.password)) !== signIn ||
        now.some((g) => g.check) !== check,
    );
  }
}

/**
 * The form in Njia's own frame. Null if it needs a window instead: some sites
 * refuse to show in a frame after all, and signing in rarely works in one.
 */
async function inFrame(root: FormAt): Promise<Found | null> {
  for (const until = Date.now() + 15_000; Date.now() < until; await pause(1000)) {
    const seen = await watchForm(root);
    if (seen?.some((g) => g.pages.some((p) => p.password))) return null;
    const form = seen && formIn(seen);
    const found = form && (await settled(form.tabId));
    if (found) return found;
  }
  return null;
}

const fix = (problem: string) =>
  `${problem.replace(/[.\s]+$/, "")}. Fix it, then press Continue.`;
const list = (labels: string[]) =>
  `${labels.slice(0, 3).join(", ")}${labels.length > 3 ? ` and ${labels.length - 3} more` : ""}`;

async function playOne(
  app: Application,
  send: boolean,
  note: (text: string) => void,
): Promise<{ state: PlayResult; note?: string; emailed?: boolean }> {
  const info = await formPage(app.id);
  if (info.emailed)
    return {
      state: "needs_you",
      note: "They want an email instead. Njia has written it: check it in Applications, then send it.",
      emailed: true,
    };
  if (info.maybeSent)
    return {
      state: "unsure",
      note: "This may have been sent before. Check with them first.",
    };
  if (!info.fillable)
    throw new NeedsYou("Their site only takes applications in person.");

  note("Opening their form");
  let base: FormAt | null = null;
  let first: Found | null = null;
  if (info.framed) {
    set({ frame: { id: app.id, url: info.url } });
    base = await frameForm();
    first = base && (info.advert ? await reach(app, base, true) : await inFrame(base));
    if (!first) set({ frame: null });
  }
  // An advert's Apply button may open the form in a tab of its own.
  const framed = !!first && first.at.tabId === base?.tabId && !!play.frame;
  if (!first || !base) {
    base = await showForm(info.url);
    if (!base) throw new NeedsYou("Their form didn’t open.");
    beside = base;
    tellPage(app.id);
    first = await reach(app, base, info.advert);
  }
  const root = base;
  let found = first;
  /** Only the user knows whether it went. The form is still in front of them. */
  const userSent = async (at: FormAt, text: string) => {
    try {
      await waitForUser(app, at, text, () => false, [], "I’ve sent it");
      return true;
    } catch (e) {
      if (e instanceof NeedsYou) return false;
      throw e;
    }
  };
  // Fields already dealt with. Asking about them again could cost AI for nothing.
  const asked = new Set<string>();
  // What the profile didn't settle, so Njia suggested it.
  const wrote: string[] = [];
  /** The page the user last had a countdown on, so there's only one for each. */
  let shownAt: string | null = null;
  /** The same for their check that a person is there. */
  let passedAt: string | null = null;
  const key = (f: Found, id: string, label: string) =>
    `${f.at.tabId} ${f.page.url} ${id} ${label}`;

  for (let n = 0; n < MAX_STEPS; n++) {
    const { at, page }: Found = found;
    const fresh = page.fields.filter((f) => !f.value && !asked.has(key(found, f.id, f.label)));
    if (fresh.length > 0) {
      fresh.forEach((f) => asked.add(key(found, f.id, f.label)));
      note("Writing your answers");
      const { answers, ownWords, yours: theirs = [] } = await answerForm(app.id, page);
      note("Filling it in");
      const failed = await fillForm(at, answers);
      if (failed) {
        rememberForm(at, app.id);
        const filled = new Set(answers.map((a) => a.id).filter((id) => !failed.includes(id)));
        note("Writing the rest");
        let trouble = ownWords ? `${OWN_WORDS} ` : "";
        const drafted = await draftRest(app.id, at, filled, ownWords).catch((e: unknown) => {
          trouble = `${wordsOf(e)} `;
          return [];
        });
        wrote.push(...drafted.map((f) => f.label));
        drafted.forEach((f) => {
          filled.add(f.id);
          asked.add(key(found, f.id, f.label));
        });
        const yours = page.fields.filter((f) => f.required && !f.value && !filled.has(f.id));
        const unsure = new Set([...yours, ...drafted].map((f) => f.id));
        const helped = page.fields.filter((f) => f.kind !== "file" && (f.kind === "long" || unsure.has(f.id)));
        const asks = split(yours, theirs);
        update(app.id, { help: helped.length > 0 ? { at, fields: helped, ownWords: !!ownWords, ...asks } : undefined });
        // Suggestions never go out before the user has had a chance to see them.
        const suggested = send && drafted.length > 0;
        const auto = suggested && alone;
        const check = suggested && !auto;
        // Njia asks for what's missing. It stays here until the user closes that.
        if (asks.missing.length > 0 && !movesOn()) set({ helping: true });
        if (yours.length > 0 || check)
          await waitForUser(
            app,
            at,
            [
              check && `Njia suggested: ${list(drafted.map((f) => f.label))}. Check ${drafted.length === 1 ? "it" : "them"} on the form.`,
              yours.length > 0 && `${trouble}Only you can answer: ${list(yours.map((f) => f.label))}.`,
              check && "Then press Continue.",
            ]
              .filter(Boolean)
              .join(" "),
            (seen) => {
              if (check) return false;
              const pages = seen.find((g) => g.tabId === at.tabId)?.pages ?? [];
              return pages.length > 0 && pages.every((p) => p.blank === 0 && !p.typing);
            },
            yours.map((f) => f.id),
          );
        if (auto) {
          await countdown(app, at, `Njia suggested: ${list(drafted.map((f) => f.label))}.`);
          shownAt = shape(found);
        }
      }
      // An answer can bring up more questions, and some buttons only show then.
      found = await again(app, root, at);
      continue;
    }

    if (page.captcha && passedAt !== shape(found)) {
      passedAt = shape(found);
      await waitForUser(
        app,
        at,
        "It’s filled in. Pass their check that you’re a person, then press Continue.",
        () => false,
      );
    }
    if (page.problems?.length) {
      await waitForUser(
        app,
        at,
        fix(`Their form says: ${page.problems.slice(0, 2).join("; ")}`),
        () => false,
      );
      found = await again(app, root, at);
      if (found.page.problems?.length)
        throw new NeedsYou(`Their form says: ${found.page.problems[0]}`);
      continue;
    }
    if (page.next) {
      update(app.id, { note: "Going to the next page", help: undefined });
      await pressNext(at, page.next);
      const next = await changed(at.tabId, found);
      if (!next)
        await waitForUser(
          app,
          at,
          "Their form didn’t move on. Go to its next page, then press Continue.",
          () => false,
        );
      found = next ?? (await reach(app, root, false));
      continue;
    }
    if (!page.submit)
      throw new NeedsYou("It’s filled in, but Njia can’t find their send button.");
    if (!send) {
      const first = wrote.length > 0 ? ` Njia suggested ${list(wrote)}, so check ${wrote.length === 1 ? "that" : "those"} first.` : "";
      if (!framed) return { state: "filled", note: `Check it in its tab, then send it.${first}` };
      if (!(await userSent(at, `It’s filled in. Check it and press send on their form.${first}`)))
        return { state: "needs_you", note: "Filled in, but not sent." };
      forgetForm(app.id);
      await recordOutcome(app.id, { status: "unsure", url: at.url });
      await recordOutcome(app.id, { status: "sent" });
      return { state: "sent" };
    }

    if (play.items.length === 1 && alone && shownAt !== shape(found)) {
      await countdown(app, at, "It’s filled in and ready to send.");
      shownAt = shape(found);
      // They may have changed something meanwhile.
      found = await again(app, root, at);
      continue;
    }

    note("Sending it");
    // Recorded first: whatever happens next, it's never sent twice.
    await recordOutcome(app.id, { status: "unsure", url: at.url });
    const result = await sendForm(at, page.submit).catch(() => null);
    if (result?.status !== "blocked") forgetForm(app.id);
    if (result?.status === "sent") {
      await recordOutcome(app.id, { status: "sent" });
      if (!framed) await closeForm(at).catch(() => undefined);
      return { state: "sent" };
    }
    if (
      result?.status !== "blocked" &&
      framed &&
      (await userSent(at, "Their site didn’t confirm it. If you can see that it went, press I’ve sent it."))
    ) {
      await recordOutcome(app.id, { status: "sent" });
      return { state: "sent" };
    }
    if (result?.status !== "blocked")
      return {
        state: "unsure",
        note: framed
          ? "Their site didn’t confirm it. Check with them before you apply again."
          : "Their site didn’t confirm it. Check its tab before you apply again.",
      };
    // Their site turned it back, so nothing went. The user puts it right, then it's tried again.
    await recordOutcome(app.id, { status: "blocked", reason: result.reason });
    if (result.final) throw new NeedsYou(result.reason);
    await waitForUser(app, at, fix(result.reason), () => false);
    asked.clear();
    shownAt = passedAt = null;
    found = await reach(app, root, false);
  }
  throw new NeedsYou("Their form goes on longer than expected.");
}

/** Reads the form again, finding it anew if the page has moved on. */
const again = async (app: Application, root: FormAt, at: FormAt) =>
  (await readForm({ tabId: at.tabId })) ?? (await reach(app, root, false));

const shape = (f: Found | null) =>
  f && `${f.page.url} ${f.page.fields.map((x) => x.id).join()}`;

/** The form once it has stopped changing. Many sites draw it a moment after the page loads. */
async function settled(tabId: number): Promise<Found | null> {
  let last: Found | null = null;
  for (let n = 0; n < 12; n++) {
    const now = await readForm({ tabId });
    if (now && shape(now) === shape(last)) return now;
    last = now;
    await pause(1000);
  }
  return last;
}

/** The next page, or null if it stayed on the same one. */
async function changed(tabId: number, before: Found): Promise<Found | null> {
  for (let n = 0; n < 4; n++) {
    const now = await settled(tabId);
    if (now && shape(now) !== shape(before)) return now;
  }
  return null;
}
