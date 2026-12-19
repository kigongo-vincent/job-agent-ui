import { useSyncExternalStore } from "react";
import type { Application } from "../api/types";

/** Which employer's form is open in the shared window (mounted once in the app shell). */
let snap: { app: Application | null; open: boolean } = {
  app: null,
  open: false,
};
const subs = new Set<() => void>();
const set = (next: typeof snap) => {
  snap = next;
  subs.forEach((f) => f());
};

export const openSite = (app: Application) => set({ app, open: true });
export const closeSite = () => set({ ...snap, open: false }); // keep `app` so the closing animation still has content

export const useSiteHost = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => snap,
  );
