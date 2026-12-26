import { answerForm } from "../api/queries";
import type { FormPage } from "../api/types";
import { fillForm, readForm, type FormAt } from "./extension";

type Field = FormPage["fields"][number];
/** Njia can't choose a file, and never ticks a box that may be left alone. */
const draftable = (f: Field) =>
  !f.value && f.kind !== "file" && (f.required || f.kind !== "tick");

/** Said when their form only takes what the user wrote. */
export const OWN_WORDS =
  "This form doesn’t allow AI, so Njia wrote nothing for you. Answer the open questions in your own words.";

/**
 * Drafts what's still empty on the form after the first pass: what the user's
 * profile doesn't settle, personal questions included. They must check these.
 * `filled` are the fields that have an answer already.
 */
export async function draftRest(id: string, at: FormAt, filled: Set<string>, ownWords = false) {
  const now = await readForm({ tabId: at.tabId });
  const fields = now?.page.fields.filter((f) => draftable(f) && !filled.has(f.id)) ?? [];
  if (!now || fields.length === 0) return [];
  const { answers } = await answerForm(id, { ...now.page, fields }, true, ownWords);
  const failed = (await fillForm(now.at, answers)) ?? answers.map((a) => a.id);
  return fields.filter(
    (f) => answers.some((a) => a.id === f.id) && !failed.includes(f.id),
  );
}
