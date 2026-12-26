import { useSyncExternalStore } from "react";
import { toast } from "@/shared/lib/toast";
import type { Application } from "../api/types";

/** Which employer's form is open in the shared window (mounted once in the app shell). */
let snap: {
  app: Application | null;
  open: boolean;
  /** The user finishes this one, so Njia doesn't send it by itself. */
  byHand: boolean;
} = { app: null, open: false, byHand: false };
const subs = new Set<() => void>();
const set = (next: typeof snap) => {
  snap = next;
  subs.forEach((f) => f());
};

/** While applications are played, the extension is busy with them. */
let locked = false;
export const lockSite = (on: boolean) => void (locked = on);

export const openSite = (app: Application, byHand = false) =>
  locked
    ? toast("Njia is filling in forms", { body: "Open this one when it’s done." })
    : set({ app, open: true, byHand });
export const closeSite = () => set({ ...snap, open: false }); // keep `app` so the closing animation still has content

/** Closes the window if it's on this application. */
export const closeSiteOf = (id: string) => void (snap.app?.id === id && closeSite());

export const useSiteHost = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => snap,
  );
