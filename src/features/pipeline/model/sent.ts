import type { FormAt } from "./extension";

/**
 * Which application was filled in on which tab, so Njia knows what was sent
 * when the extension sees a site confirm it. It outlives a refresh of Njia.
 */
const KEY = "njia.filled-forms";
const all = (): Record<string, string> =>
  JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
const save = (forms: Record<string, string>) =>
  sessionStorage.setItem(KEY, JSON.stringify(forms));

export const rememberForm = (at: FormAt, id: string) =>
  save({ ...all(), [at.tabId]: id });

/** It's settled, so nothing its tabs say later counts. */
export const forgetForm = (id: string) =>
  save(Object.fromEntries(Object.entries(all()).filter(([, a]) => a !== id)));

export const formOn = (tabId: number): string | undefined => all()[tabId];
