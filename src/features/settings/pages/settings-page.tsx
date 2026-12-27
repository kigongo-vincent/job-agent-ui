import {
  Bell,
  CalendarPlus,
  PaperPlaneTilt,
  BellRinging,
  Plugs,
  Robot,
  UserCircle,
  CheckCircle,
  CircleNotch,
  Clock,
  DownloadSimple,
  Infinity as InfinityIcon,
  Moon,
  Pause,
  Play,
  SignOut,
  Trash,
  TrashSimple,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useMutationState } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useSession, useSignOut, type GoogleGrants } from "@/features/auth";
import { useClearApplications } from "@/features/pipeline";
import { fitOf } from "@/features/jobs";
import type { AutonomySettings, Pick } from "@/features/onboarding";
import { useTab } from "@/shared/hooks/use-tab";
import {
  Badge,
  Button,
  Field,
  GmailLogo,
  GoogleCalendarLogo,
  GoogleDriveLogo,
  Input,
  Menu,
  Modal,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Segmented,
  Skeleton,
  Slider,
  Switch,
  TagInput,
} from "@/shared/ui";
import { confirm } from "@/shared/lib/confirm";
import { toast } from "@/shared/lib/toast";
import { http } from "@/lib/api";
import { cn } from "@/shared/lib/cn";
import { fadeUp, stagger } from "@/shared/lib/motion";
import {
  settingsKeys,
  useConnectGoogle,
  useDeleteAccount,
  usePreviewSettings,
  useRevokeGoogle,
  useSaveSettings,
  useSendTestEmail,
  useSendTestInvite,
  useSettings,
  useAIUsage,
} from "../api/queries";
import { dateTime, shortDate } from "@/shared/lib/format";
import type { NotificationPrefs, Settings } from "../api/types";

type SettingsTab = "agent" | "notifications" | "connections" | "account";

const TABS: { value: SettingsTab; label: string; icon: ReactNode }[] = [
  { value: "agent", label: "Agent", icon: <Robot /> },
  { value: "notifications", label: "Notifications", icon: <Bell /> },
  { value: "connections", label: "Connections", icon: <Plugs /> },
  { value: "account", label: "Account", icon: <UserCircle /> },
];

const LEVELS: {
  value: AutonomySettings["level"];
  label: string;
  body: string;
}[] = [
  {
    value: "manual",
    label: "Manual",
    body: "The agent finds and scores jobs. You apply yourself.",
  },
  {
    value: "review",
    label: "Review",
    body: "The agent prepares everything. You approve each one.",
  },
  {
    value: "threshold",
    label: "Threshold",
    body: "Email applications for jobs that fit you well go out on their own. The rest wait for you.",
  },
  {
    value: "autonomous",
    label: "Autonomous",
    body: "Email applications for every good match are sent without asking. You only finish the ones on employers’ own sites.",
  },
];

const PICKS: { value: Pick; label: string; body: string }[] = [
  {
    value: "any",
    label: "Everything",
    body: "Every open job in your line of work, however weak the fit. Only your limits hold it back.",
  },
  {
    value: "broad",
    label: "Broad",
    body: "Fair matches too, and adverts that don’t say much.",
  },
  {
    value: "balanced",
    label: "Balanced",
    body: "Good matches, even if the role or level is a little off.",
  },
  {
    value: "close",
    label: "Close",
    body: "Strong matches only, in the kind of role you want and at your level.",
  },
  {
    value: "exact",
    label: "Exact",
    body: "Only jobs where your role, level, skills and experience all match. The fewest applications.",
  },
];

const NOTIFY: { key: keyof NotificationPrefs; label: string }[] = [
  { key: "drafts", label: "Drafts that need my input" },
  { key: "sent", label: "Applications sent" },
  { key: "replies", label: "Replies from employers" },
  { key: "interviews", label: "Interview reminders" },
  { key: "dailyDigest", label: "Daily email summary" },
];

const GRANTS: { key: keyof GoogleGrants; label: string; body: string }[] = [
  {
    key: "gmailSend",
    label: "Send from Gmail",
    body: "Applies by email from your own address.",
  },
  {
    key: "gmailRead",
    label: "Read replies",
    body: "Moves applications along when employers reply.",
  },
  {
    key: "calendar",
    label: "Calendar",
    body: "Adds interviews to your calendar.",
  },
  {
    key: "drive",
    label: "Drive",
    body: "Add documents from Drive, and save them to a Njia folder. Njia only sees files you pick.",
  },
];

export function SettingsPage() {
  const [tab, setTab] = useTab<SettingsTab>(
    ["agent", "notifications", "connections", "account"],
    "agent",
  );
  const { data, isPending, isError, error } = useSettings();
  const save = useSaveSettings();
  const preview = usePreviewSettings();

  if (isPending)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    );
  if (isError)
    return (
      <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">
        {error.message}
      </p>
    );

  const patch = (p: Partial<Settings>, done?: string) =>
    save.mutate(
      { ...data, ...p },
      {
        onSuccess: () => done && toast.success(done),
        onError: (e) => toast.error("Couldn't save", { body: e.message }),
      },
    );
  const patchAutonomy = (p: Partial<AutonomySettings>, done?: string) =>
    patch({ autonomy: { ...data.autonomy, ...p } }, done);
  const setLevel = async (l: AutonomySettings["level"]) => {
    if (l === "autonomous") {
      const ok = await confirm({
        title: "Let the agent send everything?",
        body: "Good matches that take applications by email will be applied to from your Gmail without asking you. You can still cancel each one before it leaves, and your limits apply.",
        confirmLabel: "Turn on autonomous",
      });
      if (!ok) return;
    }
    patchAutonomy(
      { level: l },
      `Autonomy set to ${LEVELS.find((x) => x.value === l)?.label}`,
    );
  };
  const pauseFor = (hours: number | null, what: string) =>
    patch(
      {
        paused: true,
        pausedUntil:
          hours === null
            ? null
            : new Date(Date.now() + hours * 3600_000).toISOString(),
      },
      `Sending paused ${what}`,
    );
  // Sliders: show every step while dragging, save once on release.
  const slide = (p: (v: number) => Partial<Settings>) => ({
    onValueChange: (v: number) => preview({ ...data, ...p(v) }),
    onValueCommit: ([v]: number[]) => v !== undefined && patch(p(v)),
  });
  const slideAutonomy = (k: "threshold" | "dailyCap") =>
    slide((v) => ({ autonomy: { ...data.autonomy, [k]: v } }));
  const picksAlone = ["threshold", "autonomous"].includes(data.autonomy.level);
  const level = LEVELS.find((l) => l.value === data.autonomy.level);

  return (
    <motion.div
      variants={stagger(0.05)}
      initial="initial"
      animate="animate"
      className="grid gap-4"
    >
      <motion.header
        variants={fadeUp}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            {/* Phones open one section at a time from the You tab, so name that section. */}
            <span className="sm:hidden">
              {tab === "agent"
                ? "Your agent"
                : TABS.find((t) => t.value === tab)?.label}
            </span>
            <span className="max-sm:hidden">Settings</span>
          </h1>
          <p className="max-sm:hidden text-[0.9375rem] text-fg-muted">
            How much the agent does for you, and how it reaches you.
          </p>
        </div>
        <SaveStatus />
      </motion.header>

      {/* Desktop: the sidebar sub-menu picks the section, so name it here. */}
      <h2 className="hidden text-lg font-semibold text-fg lg:block">
        {TABS.find((t) => t.value === tab)?.label}
      </h2>
      {/* Tablets only: on desktop the sidebar sub-menu picks the section. */}
      <motion.div variants={fadeUp} className="max-sm:hidden lg:hidden">
        <Segmented
          label="Settings section"
          value={tab}
          onChange={setTab}
          options={TABS}
        />
      </motion.div>

      {tab === "agent" && (
        <>
          {/* Kill switch (FR-AUT-4): its own block so it's always easy to find. */}
          <motion.section
            variants={fadeUp}
            className={cn(
              "flex flex-wrap items-center justify-between gap-4 rounded-xl p-5 sm:p-6",
              data.paused ? "bg-warning-soft" : "bg-surface-1",
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg text-lg",
                  data.paused
                    ? "bg-warning text-fg-inverse"
                    : "bg-success-soft text-success-fg",
                )}
              >
                {data.paused ? <Pause /> : <Play />}
              </span>
              <div className="space-y-0.5">
                <p
                  className={cn(
                    "font-semibold",
                    data.paused ? "text-warning-fg" : "text-fg",
                  )}
                >
                  {data.paused ? "Sending is paused" : "Agent is sending"}
                </p>
                <p
                  className={cn(
                    "text-sm",
                    data.paused ? "text-warning-fg" : "text-fg-muted",
                  )}
                >
                  {data.paused
                    ? data.pausedUntil
                      ? `Resumes ${new Date(data.pausedUntil).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}. Searching continues.`
                      : "Nothing goes out until you resume. Searching continues."
                    : "Pause stops every email and form at once."}
                </p>
              </div>
            </div>
            {data.paused ? (
              <Button
                leading={<Play />}
                onClick={() =>
                  patch({ paused: false, pausedUntil: null }, "Sending resumed")
                }
              >
                Resume
              </Button>
            ) : (
              <Menu
                label="Pause sending"
                trigger={
                  <Button variant="secondary" leading={<Pause />}>
                    Pause sending
                  </Button>
                }
              >
                <MenuLabel>Pause for</MenuLabel>
                <MenuItem
                  icon={<Clock />}
                  onSelect={() => pauseFor(1, "for an hour")}
                >
                  1 hour
                </MenuItem>
                <MenuItem
                  icon={<Moon />}
                  onSelect={() =>
                    pauseFor(hoursUntilTomorrow(), "until tomorrow")
                  }
                >
                  Until tomorrow, 8:00
                </MenuItem>
                <MenuItem
                  icon={<Clock />}
                  onSelect={() => pauseFor(24 * 7, "for a week")}
                >
                  1 week
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  icon={<InfinityIcon />}
                  onSelect={() => pauseFor(null, "until you resume")}
                >
                  Until I resume
                </MenuItem>
              </Menu>
            )}
          </motion.section>

          <div className="grid gap-4 xl:grid-cols-2">
            <Block
              title="Autonomy"
              sub={<span className="max-sm:hidden">{level?.body}</span>}
            >
              <Segmented
                label="Autonomy level"
                value={data.autonomy.level}
                onChange={(l) => void setLevel(l)}
                options={LEVELS}
                className="flex w-full max-sm:hidden"
              />
              <ChoiceList
                className="sm:hidden"
                label="Autonomy level"
                options={LEVELS}
                value={data.autonomy.level}
                onChange={(l) => void setLevel(l)}
              />
              {data.autonomy.level === "threshold" && (
                <Row
                  label="Send on its own when the fit is at least"
                  value={`${fitOf(data.autonomy.threshold).label} (${data.autonomy.threshold})`}
                >
                  <Slider
                    label="Score threshold"
                    min={50}
                    max={95}
                    step={5}
                    value={data.autonomy.threshold}
                    {...slideAutonomy("threshold")}
                  />
                </Row>
              )}
              <Toggle
                label="Apply by email"
                checked={data.autonomy.channels.email}
                onChange={(v) =>
                  patchAutonomy(
                    { channels: { ...data.autonomy.channels, email: v } },
                    v ? "Email applications on" : "Email applications off",
                  )
                }
              />
              <Toggle
                label="Get web forms ready for you"
                checked={data.autonomy.channels.forms}
                onChange={(v) =>
                  patchAutonomy(
                    {
                      channels: {
                        ...data.autonomy.channels,
                        forms: v,
                        submitForms: v && !!data.autonomy.channels.submitForms,
                        answerAll: v && !!data.autonomy.channels.answerAll,
                      },
                    },
                    v
                      ? "Web forms will be prepared"
                      : "Web forms are left to you",
                  )
                }
              />
              <Toggle
                label="Fill in and send web forms too"
                checked={!!data.autonomy.channels.submitForms}
                onChange={(v) =>
                  patchAutonomy(
                    {
                      channels: {
                        ...data.autonomy.channels,
                        forms: v || data.autonomy.channels.forms,
                        submitForms: v,
                        answerAll: v && !!data.autonomy.channels.answerAll,
                      },
                    },
                    v
                      ? "Njia will send web forms too"
                      : "Web forms wait for you",
                  )
                }
              />
              <Toggle
                label="Answer everything, even pay and dates my profile doesn’t give, and send without asking me"
                checked={!!data.autonomy.channels.answerAll}
                onChange={(v) =>
                  patchAutonomy(
                    {
                      channels: {
                        ...data.autonomy.channels,
                        forms: v || data.autonomy.channels.forms,
                        submitForms: v || !!data.autonomy.channels.submitForms,
                        answerAll: v,
                      },
                    },
                    v
                      ? "Njia answers everything it can"
                      : "Njia asks you what your profile doesn’t say",
                  )
                }
              />
            </Block>

            <Block
              title="How picky to be"
              sub={
                picksAlone
                  ? "Which jobs the agent may apply to by itself."
                  : "Used once autonomy is Threshold or Autonomous. Until then, you pick the jobs."
              }
            >
              <ChoiceList
                label="How picky to be"
                options={PICKS}
                value={data.autonomy.pick || "balanced"}
                onChange={(pick) =>
                  patchAutonomy(
                    { pick },
                    `Picking jobs: ${PICKS.find((p) => p.value === pick)?.label}`,
                  )
                }
              />
              {data.autonomy.level === "threshold" && (
                <p className="text-sm text-fg-muted">
                  The fit you set under Autonomy counts too.
                </p>
              )}
            </Block>

            <Block
              title="Never apply to"
              sub="Your current employer, or anyone else you want to avoid."
            >
              <TagInput
                value={data.blocklist}
                onChange={(blocklist) => {
                  const before = data.blocklist;
                  const added = blocklist.find((b) => !before.includes(b));
                  const removed = before.find((b) => !blocklist.includes(b));
                  patch({ blocklist });
                  if (added) toast.success(`${added} blocked`);
                  if (removed)
                    toast.success(`${removed} unblocked`, {
                      action: {
                        label: "Undo",
                        onClick: () => patch({ blocklist: before }),
                      },
                    });
                }}
                placeholder="Company name"
              />
              <Toggle
                label="Also hide their jobs from my list"
                checked={data.hideBlocked}
                onChange={(v) => patch({ hideBlocked: v })}
              />
            </Block>
          </div>

          <Block title="Limits" sub="Caps keep the agent from overdoing it.">
            <div className="grid gap-x-10 gap-y-6 md:grid-cols-3">
              <Row
                label="Applications per day"
                value={String(data.autonomy.dailyCap)}
              >
                <Slider
                  label="Applications per day"
                  min={1}
                  max={200}
                  value={data.autonomy.dailyCap}
                  {...slideAutonomy("dailyCap")}
                />
              </Row>
              <Row label="Applications per week" value={String(data.weeklyCap)}>
                <Slider
                  label="Applications per week"
                  min={5}
                  max={1000}
                  step={5}
                  value={data.weeklyCap}
                  {...slide((v) => ({ weeklyCap: v }))}
                />
              </Row>
              <Row
                label="Time to cancel an email after it's queued"
                value={`${data.undoMinutes} min`}
              >
                <Slider
                  label="Undo window in minutes"
                  min={0}
                  max={60}
                  step={5}
                  value={data.undoMinutes}
                  {...slide((v) => ({ undoMinutes: v }))}
                />
              </Row>
            </div>
          </Block>
        </>
      )}

      {tab === "notifications" && (
        <Block
          title="Notifications"
          aside={
            <Button
              size="sm"
              variant="ghost"
              leading={<BellRinging />}
              onClick={() =>
                toast("This is a test notification", {
                  body: "Notifications are working.",
                })
              }
            >
              Send a test
            </Button>
          }
        >
          <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {NOTIFY.map((n) => (
              <Toggle
                key={n.key}
                label={n.label}
                checked={data.notifications[n.key]}
                onChange={(v) =>
                  patch({
                    notifications: { ...data.notifications, [n.key]: v },
                  })
                }
              />
            ))}
          </div>
        </Block>
      )}

      {tab === "connections" && (
        <>
          <Connections />
          <AIAllowance />
        </>
      )}

      {tab === "account" && <DataAndAccount />}
    </motion.div>
  );
}

/** Phones: one row per level with what it means, instead of four cramped tabs. */
function ChoiceList<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string; body: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("space-y-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left",
            value === o.value ? "bg-surface-2" : "text-fg-muted",
          )}
        >
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block font-medium text-fg">{o.label}</span>
            <span className="block text-sm text-fg-muted">{o.body}</span>
          </span>
          <CheckCircle
            className={cn(
              "size-5 shrink-0 text-primary-ink",
              value !== o.value && "invisible",
            )}
          />
        </button>
      ))}
    </div>
  );
}

function AIAllowance() {
  const { data } = useAIUsage();
  if (!data) return null;
  const off = !data.enabled || data.capCents === 0;
  const share =
    data.capCents > 0 ? Math.min(1, data.spentCents / data.capCents) : 1;
  const money = (c: number) => `$${(c / 100).toFixed(2)}`;

  return (
    <Block
      title="AI allowance"
      sub={
        off
          ? "AI features are off for your account. Ask the admin to turn them on."
          : `Resets ${shortDate(data.resetsAt)}. Reading your CV and other AI help come out of it.`
      }
    >
      {!off && (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium text-fg">
              {money(data.spentCents)} used
            </span>
            <span className="text-fg-muted">
              of {money(data.capCents)} this month
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn(
                "h-full rounded-full",
                share >= 1 ? "bg-warning" : "bg-primary",
              )}
              style={{ width: `${share * 100}%` }}
            />
          </div>
          {share >= 1 && (
            <p className="text-sm text-warning-fg">
              You've used it all. AI help pauses until it resets; everything
              else keeps working.
            </p>
          )}
        </div>
      )}
    </Block>
  );
}

function Block({
  title,
  sub,
  aside,
  children,
  className,
}: {
  title: string;
  sub?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section
      variants={fadeUp}
      className={cn("space-y-5 rounded-xl bg-surface-1 p-5 sm:p-6", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-semibold text-fg">{title}</h2>
          {sub && <p className="text-sm text-fg-muted">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </motion.section>
  );
}

function Row({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-fg">{label}</span>
        <span className="font-semibold tabular-nums text-fg">{value}</span>
      </div>
      {children}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-fg">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </label>
  );
}

const APPS: {
  name: string;
  logo: ReactNode;
  perms: (typeof GRANTS)[number][];
  test?: TestKind;
}[] = [
  {
    name: "Gmail",
    logo: <GmailLogo className="size-6" />,
    perms: GRANTS.filter((g) => g.key === "gmailSend" || g.key === "gmailRead"),
    test: "email",
  },
  {
    name: "Google Calendar",
    logo: <GoogleCalendarLogo className="size-6" />,
    perms: GRANTS.filter((g) => g.key === "calendar"),
    test: "invite",
  },
  {
    name: "Google Drive",
    logo: <GoogleDriveLogo className="size-6" />,
    perms: GRANTS.filter((g) => g.key === "drive"),
  },
];

const RETURN_NOTES: Record<
  string,
  { ok: boolean; title: string; body?: string }
> = {
  connected: { ok: true, title: "Google connected" },
  partial: {
    ok: false,
    title: "Some permissions were left off",
    body: "Connect again and tick every box on Google’s screen.",
  },
  denied: { ok: false, title: "Google connection was cancelled" },
  unavailable: { ok: false, title: "Google isn’t set up on the server yet" },
};

type TestKind = "email" | "invite";

/** Sends a real test through the user's Gmail or Calendar, so they can see it work. */
function TestSend({
  kind,
  email,
  onClose,
}: {
  kind: TestKind | null;
  email: string;
  onClose: () => void;
}) {
  const sendEmail = useSendTestEmail();
  const sendInvite = useSendTestInvite();
  const [to, setTo] = useState("");
  const busy = sendEmail.isPending || sendInvite.isPending;
  const close = () => (setTo(""), onClose());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const address = to.trim() || undefined;
    if (kind === "email")
      sendEmail.mutate(address, {
        onSuccess: (r) => (
          toast.success("Test email sent", {
            body: `From ${email} to ${r.to}. Check that inbox.`,
          }),
          close()
        ),
        onError: (err) =>
          toast.error("Couldn't send it", { body: err.message }),
      });
    else
      sendInvite.mutate(address, {
        onSuccess: (r) => (
          toast.success("Test invite added", {
            body: `${dateTime(r.startsAt)}, invites sent to ${r.attendees.join(", ")}.`,
            action: {
              label: "Open",
              onClick: () => window.open(r.link, "_blank", "noopener"),
            },
          }),
          close()
        ),
        onError: (err) => toast.error("Couldn't add it", { body: err.message }),
      });
  };

  return (
    <Modal
      open={!!kind}
      onOpenChange={(o) => !o && close()}
      title={kind === "email" ? "Send a test email" : "Send a test invite"}
      description={
        kind === "email"
          ? `A short note goes out from ${email} through your Gmail, exactly the way applications will.`
          : "A 30-minute “Njia test interview” is added to your calendar at the next full hour. You can delete it afterwards."
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field
          label={kind === "email" ? "Send to" : "Also invite"}
          optional
          hint={
            kind === "email"
              ? `Leave empty to send it to yourself (${email}).`
              : "Someone else to receive the invite email, e.g. a second inbox of yours."
          }
        >
          <Input
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder={kind === "email" ? email : "name@example.com"}
          />
        </Field>
        <div className="form-actions">
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {kind === "email" ? "Send email" : "Add to calendar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Reports the outcome of a Google connect round-trip once, then drops it from the URL. */
function useGoogleReturnNote() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const note = RETURN_NOTES[url.searchParams.get("google") ?? ""];
    if (!note) return;
    url.searchParams.delete("google");
    window.history.replaceState(window.history.state, "", url);
    if (note.ok) toast.success(note.title);
    else toast.error(note.title, note.body ? { body: note.body } : undefined);
  }, []);
}

function Connections() {
  const { data: session } = useSession();
  const connect = useConnectGoogle();
  const revoke = useRevokeGoogle();
  const [testing, setTesting] = useState<TestKind | null>(null);
  useGoogleReturnNote();
  if (!session) return null;

  const missing = GRANTS.filter((g) => !session.grants[g.key]).map(
    (g) => g.key,
  );
  const onError = (e: Error) =>
    toast.error("Couldn't connect", { body: e.message });

  const toggle = async (g: (typeof GRANTS)[number], on: boolean) => {
    if (on) return connect.mutate([g.key], { onError });
    const ok = await confirm({
      title: `Turn off “${g.label.toLowerCase()}”?`,
      body:
        g.key === "gmailSend"
          ? "Applications by email will wait as drafts until you turn it back on."
          : "You can turn it back on at any time.",
      confirmLabel: "Turn off",
      danger: g.key === "gmailSend",
    });
    if (ok)
      revoke.mutate([g.key], {
        onSuccess: () => toast.success(`${g.label} turned off`),
        onError: (e) =>
          toast.error("Couldn't turn it off", { body: e.message }),
      });
  };

  return (
    <Block
      title="Connected apps"
      sub={`Google account · ${session.user.email}`}
      aside={
        missing.length > 0 && (
          <Button
            size="sm"
            loading={
              connect.isPending && connect.variables?.length === missing.length
            }
            onClick={() => connect.mutate(missing, { onError })}
          >
            {missing.length === GRANTS.length
              ? "Connect all"
              : "Connect the rest"}
          </Button>
        )
      }
    >
      <ul className="space-y-3">
        {APPS.map((app) => {
          const on = app.perms.filter((g) => session.grants[g.key]).length;
          const status =
            on === app.perms.length
              ? { tone: "success", text: "Connected" }
              : on > 0
                ? { tone: "warning", text: "Partly connected" }
                : { tone: "neutral", text: "Not connected" };
          return (
            <li key={app.name} className="rounded-lg bg-surface-2 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-md bg-surface-1">
                  {app.logo}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-fg">{app.name}</p>
                  <p className="truncate text-xs text-fg-muted">
                    {session.user.email}
                  </p>
                </div>
                <Badge
                  tone={status.tone as "success" | "warning" | "neutral"}
                  dot
                >
                  {status.text}
                </Badge>
              </div>
              <ul className="mt-4 space-y-3 sm:pl-14">
                {app.perms.map((g) => {
                  const busy =
                    (connect.isPending && connect.variables?.includes(g.key)) ||
                    (revoke.isPending && revoke.variables?.includes(g.key));
                  return (
                    <li key={g.key}>
                      <label className="flex cursor-pointer items-center justify-between gap-4">
                        <span className="space-y-0.5">
                          <span className="block text-sm text-fg">
                            {g.label}
                          </span>
                          <span className="block text-xs text-fg-muted">
                            {g.body}
                          </span>
                        </span>
                        <Switch
                          checked={session.grants[g.key]}
                          disabled={busy}
                          onCheckedChange={(v) => void toggle(g, v)}
                          label={g.label}
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
              {app.test &&
                session.grants[
                  app.test === "email" ? "gmailSend" : "calendar"
                ] && (
                  <div className="mt-4 sm:pl-14">
                    <Button
                      size="sm"
                      variant="secondary"
                      leading={
                        app.test === "email" ? (
                          <PaperPlaneTilt className="size-4" />
                        ) : (
                          <CalendarPlus className="size-4" />
                        )
                      }
                      onClick={() => setTesting(app.test ?? null)}
                    >
                      {app.test === "email"
                        ? "Send a test email"
                        : "Send a test invite"}
                    </Button>
                  </div>
                )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-fg-muted">
        Njia only asks Google for what you turn on here. To remove access
        completely, open{" "}
        <a
          href="https://myaccount.google.com/connections"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          your Google account permissions
        </a>
        .
      </p>
      <TestSend
        kind={testing}
        email={session.user.email}
        onClose={() => setTesting(null)}
      />
    </Block>
  );
}

/** Shows "Saving…" while any settings write is in flight, then "Saved". */
function SaveStatus() {
  const saving =
    useMutationState({
      filters: { mutationKey: settingsKeys.all, status: "pending" },
    }).length > 0;
  return (
    <p
      className="flex items-center gap-1.5 text-sm text-fg-subtle"
      aria-live="polite"
    >
      {saving ? (
        <CircleNotch className="size-4 animate-spin" />
      ) : (
        <CheckCircle className="size-4 text-success" />
      )}
      {saving ? "Saving…" : "All changes saved"}
    </p>
  );
}

const hoursUntilTomorrow = () => {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  t.setHours(8, 0, 0, 0);
  return (t.getTime() - Date.now()) / 3600_000;
};

function DataAndAccount() {
  const clear = useClearApplications();
  const del = useDeleteAccount();
  const signOut = useSignOut();
  const navigate = useNavigate();

  const exportData = async () => {
    try {
      const [settings, applications, prep] = await Promise.all([
        http.get("/settings"),
        http.get("/applications"),
        http.get("/prep"),
      ]);
      const blob = new Blob(
        [
          JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              settings,
              applications,
              prep,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "njia-export.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your data was downloaded");
    } catch (e) {
      toast.error("Couldn't export your data", { body: (e as Error).message });
    }
  };

  const clearClosed = async () => {
    if (
      await confirm({
        title: "Clear closed applications?",
        body: "Rejected, withdrawn and ghosted applications are removed from your pipeline and insights.",
        confirmLabel: "Clear",
        danger: true,
      })
    )
      clear.mutate(true, {
        onSuccess: () => toast.success("Closed applications cleared"),
      });
  };

  const deleteAccount = async () => {
    const ok = await confirm({
      title: "Delete your account?",
      body: "Your profile, applications, stories and settings are deleted, and Google access is revoked.",
      confirmLabel: "Delete my account",
      danger: true,
      typeToConfirm: "DELETE",
    });
    if (!ok) return;
    del.mutate(undefined, {
      onSuccess: () => {
        toast.success("Your account was deleted");
        void navigate({ to: "/sign-in" });
      },
      onError: (e) =>
        toast.error("Couldn't delete the account", { body: e.message }),
    });
  };

  return (
    <Block
      title="Data and account"
      sub="Your data is yours: take it with you or delete it."
    >
      <ul className="grid gap-3 lg:grid-cols-2">
        <ActionRow
          icon={<DownloadSimple />}
          title="Export your data"
          body="Settings, applications and prep as a JSON file."
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void exportData()}
          >
            Export
          </Button>
        </ActionRow>
        <ActionRow
          icon={<TrashSimple />}
          title="Clear closed applications"
          body="Keeps your pipeline and insights focused."
        >
          <Button
            size="sm"
            variant="secondary"
            loading={clear.isPending}
            onClick={() => void clearClosed()}
          >
            Clear
          </Button>
        </ActionRow>
        <ActionRow icon={<SignOut />} title="Sign out" body="On this device.">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              signOut.mutate(undefined, {
                onSettled: () => (
                  toast("Signed out"),
                  void navigate({ to: "/sign-in" })
                ),
              })
            }
          >
            Sign out
          </Button>
        </ActionRow>
        <ActionRow
          icon={<Trash />}
          title="Delete account"
          body="Permanent. Everything is removed."
          danger
        >
          <Button
            size="sm"
            variant="danger"
            loading={del.isPending}
            onClick={() => void deleteAccount()}
          >
            Delete account
          </Button>
        </ActionRow>
      </ul>
    </Block>
  );
}

function ActionRow({
  icon,
  title,
  body,
  danger,
  children,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-lg bg-surface-2/50 p-4">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg text-lg",
          danger
            ? "bg-danger-soft text-danger-fg"
            : "bg-surface-3 text-fg-muted",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p
          className={cn(
            "text-sm font-medium",
            danger ? "text-danger-fg" : "text-fg",
          )}
        >
          {title}
        </p>
        <p className="text-xs text-fg-muted">{body}</p>
      </div>
      {children}
    </li>
  );
}
