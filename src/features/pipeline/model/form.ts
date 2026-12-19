import type { FormFill } from "../api/types";

/** The browser is on their site right now. */
export const formBusy = (form?: FormFill | null) =>
  !!form && ["reading", "filling", "sending"].includes(form.status);

/** It may have gone already, so it's never sent again. */
export const formMaybeSent = (form?: FormFill | null) =>
  !!form && ["sending", "sent", "unsure"].includes(form.status);

/** Every question has been seen, so sending is the next step. */
export const formRead = (form?: FormFill | null) =>
  !!form && ["ready", "needs_you"].includes(form.status);
