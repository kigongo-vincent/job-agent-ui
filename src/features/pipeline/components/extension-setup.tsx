import { CopySimple, DownloadSimple } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { usePhone } from "@/shared/hooks/use-phone";
import { toast } from "@/shared/lib/toast";
import { Button, Modal } from "@/shared/ui";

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
            ? "Your version can’t do this yet."
            : "Add the Njia extension to Chrome or Edge. You only do this once."
      }
    >
      {phone ? (
        <Button className="w-full" onClick={() => onOpenChange(false)}>
          Got it
        </Button>
      ) : (
        <ol className="space-y-5">
          <Step n={1} title="Download and unzip it">
            <Button size="sm" asChild>
              <a href="/njia-extension.zip" download>
                <DownloadSimple className="size-4" /> Download
              </a>
            </Button>
          </Step>
          <Step n={2} title="Open your browser’s extensions page">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void copy()}
              trailing={<CopySimple className="size-4" />}
            >
              {ADDRESS}
            </Button>
          </Step>
          {update ? (
            <>
              <Step n={3} title="Remove the old Njia extension">
                Press Remove on its card.
              </Step>
              <Step n={4} title="Press Load unpacked">
                Pick the new “extension” folder, then refresh this page.
              </Step>
            </>
          ) : (
            <>
              <Step n={3} title="Turn on Developer mode">
                The switch is at the top right of that page.
              </Step>
              <Step n={4} title="Press Load unpacked">
                Pick the unzipped “extension” folder. Keep that folder
                afterwards.
              </Step>
            </>
          )}
        </ol>
      )}
    </Modal>
  );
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
