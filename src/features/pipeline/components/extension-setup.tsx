import { ArrowSquareOut, CopySimple, DownloadSimple } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { env } from "@/config/env";
import { usePhone } from "@/shared/hooks/use-phone";
import { toast } from "@/shared/lib/toast";
import { Button, Modal } from "@/shared/ui";
import {
  canReload,
  fromStore,
  isBehind,
  latestVersion,
  reloadExtension,
  useExtension,
} from "../model/extension";

const ADDRESS = "chrome://extensions";

/** How to add the extension. Browsers only let an extension type into another site's form. */
export function ExtensionSetup({
  update,
  open,
  onOpenChange,
}: {
  /** They have it, but too old a version. */
  update?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const phone = usePhone();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ADDRESS);
      toast.success("Copied. Paste it in a new tab.");
    } catch {
      toast.error("Couldn’t copy", { body: `Type ${ADDRESS} instead.` });
    }
  };
  return (
    <Modal
      nested
      open={open}
      onOpenChange={onOpenChange}
      title={update ? "Update the Njia extension" : "Let Njia fill in forms"}
      description={
        phone
          ? "This needs Chrome or Edge on a computer. On your phone, open the form and copy your answers from Njia."
          : update
            ? `Version ${latestVersion} is ready.`
            : "Add the Njia extension to Chrome or Edge. You only do this once."
      }
    >
      {phone ? (
        <Button className="w-full" onClick={() => onOpenChange(false)}>
          Got it
        </Button>
      ) : env.extensionStoreUrl ? (
        <div className="space-y-4">
          {update && !fromStore() && (
            <p className="text-sm text-fg-muted">
              Remove the Njia you loaded by hand first, on {ADDRESS}. Chrome keeps
              the new one up to date.
            </p>
          )}
          <Button className="w-full" asChild>
            <a href={env.extensionStoreUrl} target="_blank" rel="noreferrer">
              Add to Chrome <ArrowSquareOut className="size-4" />
            </a>
          </Button>
        </div>
      ) : (
        <Steps update={update} copy={() => void copy()} />
      )}
    </Modal>
  );
}

/** Loading it by hand, for as long as it isn't in the store. */
function Steps({ update, copy }: { update?: boolean; copy: () => void }) {
  const reload = useMutation({
    mutationFn: reloadExtension,
    onError: (e) => toast.error("Couldn’t reload it", { body: e.message }),
  });
  const address = (
    <Button
      size="sm"
      variant="secondary"
      onClick={copy}
      trailing={<CopySimple className="size-4" />}
    >
      {ADDRESS}
    </Button>
  );
  const download = (
    <Button size="sm" asChild>
      <a href="/njia-extension.zip" download>
        <DownloadSimple className="size-4" /> Download
      </a>
    </Button>
  );
  if (update)
    return (
      <ol className="space-y-5">
        <Step n={1} title="Download and unzip it">
          {download}
        </Step>
        <Step n={2} title="Replace the old folder">
          Put the new “extension” folder where the old one is, and choose Replace.
          Keep Developer mode on.
        </Step>
        {canReload() ? (
          <Step n={3} title="Reload it">
            <Button size="sm" onClick={() => reload.mutate()} loading={reload.isPending}>
              Reload the extension
            </Button>
          </Step>
        ) : (
          <Step n={3} title="Press the reload icon on Njia’s card, then refresh this page">
            {address}
          </Step>
        )}
      </ol>
    );
  return (
    <ol className="space-y-5">
      <Step n={1} title="Download and unzip it">
        {download}
      </Step>
      <Step n={2} title="Open your browser’s extensions page">
        {address}
      </Step>
      <Step n={3} title="Turn on Developer mode">
        The switch is at the top right of that page. Leave it on, or Chrome
        turns Njia off.
      </Step>
      <Step n={4} title="Press Load unpacked">
        Pick the unzipped “extension” folder. Keep that folder afterwards.
      </Step>
    </ol>
  );
}

const TOLD = "njia-extension-told";

/** Says once that a newer extension is out. Mount it in the app shell. */
export function ExtensionNotice() {
  const on = useExtension();
  const [open, setOpen] = useState(false);
  const behind = on && isBehind();
  useEffect(() => {
    if (!behind || localStorage.getItem(TOLD) === latestVersion) return;
    localStorage.setItem(TOLD, latestVersion);
    toast(`Njia extension ${latestVersion} is ready`, {
      body: "It takes a minute to update.",
      action: { label: "Update", onClick: () => setOpen(true) },
      duration: 15_000,
    });
  }, [behind]);
  return behind ? <ExtensionSetup update open={open} onOpenChange={setOpen} /> : null;
}

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3.5">
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold text-fg"
      >
        {n}
      </span>
      <div className="min-w-0 space-y-2 pt-0.5 text-sm text-fg-muted">
        <p className="font-medium text-fg">{title}</p>
        {children}
      </div>
    </li>
  );
}
