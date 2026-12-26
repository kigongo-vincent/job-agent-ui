import { useSyncExternalStore } from "react";

/**
 * Whether Njia sends a form once it's filled in, without waiting for the user
 * to check what it suggested. Off until they turn it on, on this device.
 */
const KEY = "ja.auto-send";
const subs = new Set<() => void>();

export const autoSends = () => localStorage.getItem(KEY) === "on";
export const setAutoSend = (on: boolean) => {
  if (on) localStorage.setItem(KEY, "on");
  else localStorage.removeItem(KEY);
  subs.forEach((f) => f());
};
export const useAutoSend = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), autoSends);

/** How long the user has to stop it, in seconds. */
export const GRACE = 20;
