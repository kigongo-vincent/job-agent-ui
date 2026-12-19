import {
  EnvelopeSimple,
  Eye,
  Gauge,
  HandPalm,
  Robot,
  TextAlignLeft,
} from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Badge, Slider, Switch } from "@/shared/ui";
import { useSaveAutonomy } from "../api/mutations";
import type { AutonomyLevel, AutonomySettings } from "../api/types";
import { ChoiceCard } from "../components/choice-card";
import { StepFrame } from "../components/step-frame";
import { useParts } from "../model/use-parts";
import type { StepProps } from "./types";

const LEVELS: {
  v: AutonomyLevel;
  title: string;
  body: string;
  icon: typeof Eye;
  recommended?: boolean;
}[] = [
  {
    v: "manual",
    title: "Just find jobs",
    body: "We discover and prepare everything. You apply yourself.",
    icon: HandPalm,
  },
  {
    v: "review",
    title: "Review before sending",
    body: "Every application waits for your one-tap approval.",
    icon: Eye,
    recommended: true,
  },
  {
    v: "threshold",
    title: "Auto-send strong matches",
    body: "High-scoring matches go out automatically; the rest wait for review.",
    icon: Gauge,
  },
  {
    v: "autonomous",
    title: "Fully autonomous",
    body: "Everything that passes the safety checks is sent. Emails have an undo window.",
    icon: Robot,
  },
];
const DEFAULTS: AutonomySettings = {
  level: "review",
  threshold: 85,
  channels: { email: true, forms: true, submitForms: true },
  dailyCap: 15,
};
const PARTS = ["level", "limits"] as const;

export function AutonomyStep({ state, onDone, onBack }: StepProps) {
  const save = useSaveAutonomy();
  const parts = useParts(PARTS, onBack);
  const [a, setA] = useState<AutonomySettings>(state.autonomy ?? DEFAULTS);
  const patch = (p: Partial<AutonomySettings>) => setA((x) => ({ ...x, ...p }));
  // "Just find jobs" sends nothing, so there are no limits to set.
  const finalPart = a.level === "manual" || parts.isLast;

  const copy = {
    level: {
      title: "How much should the agent do?",
      description:
        "Applications go out under your name, so start careful. You can change this later, per search.",
    },
    limits: {
      title: "Safety limits",
      description: "Caps and channels that apply even in autonomous mode.",
    },
  }[parts.part];

  return (
    <StepFrame
      step="autonomy"
      partKey={parts.part}
      part={{
        index: parts.index,
        total: a.level === "manual" ? 1 : parts.total,
      }}
      {...copy}
      onBack={parts.back}
      loading={save.isPending}
      onSubmit={(e) => {
        e.preventDefault();
        if (!finalPart) return parts.next();
        save.mutate(a, { onSuccess: onDone });
      }}
      error={save.isError ? save.error.message : null}
    >
      {parts.part === "level" && (
        <div
          role="radiogroup"
          aria-label="Autonomy level"
          className="grid gap-2"
        >
          {LEVELS.map((l) => (
            <ChoiceCard
              key={l.v}
              selected={a.level === l.v}
              onSelect={() => patch({ level: l.v })}
              icon={<l.icon />}
              title={l.title}
              body={l.body}
              badge={l.recommended ? <Badge>Recommended</Badge> : undefined}
            />
          ))}
        </div>
      )}
      {parts.part === "limits" && (
        <div className="space-y-6">
          {a.level === "threshold" && (
            <Range
              label="Auto-send at match score"
              value={a.threshold}
              suffix=""
              min={60}
              max={100}
              onChange={(v) => patch({ threshold: v })}
            />
          )}
          <Range
            label="Daily application cap"
            value={a.dailyCap}
            suffix=" / day"
            min={1}
            max={50}
            onChange={(v) => patch({ dailyCap: v })}
          />
          <div className="space-y-2">
            <ToggleRow
              icon={<EnvelopeSimple />}
              title="Apply by email"
              body="Sent from your Gmail and visible in your Sent folder"
              checked={a.channels.email}
              onChange={(v) => patch({ channels: { ...a.channels, email: v } })}
            />
            <ToggleRow
              icon={<TextAlignLeft />}
              title="Apply on web forms"
              body={
                a.level === "review"
                  ? "Njia fills in the employer’s form and sends it once you approve"
                  : a.level === "manual"
                    ? "Njia gets your answers ready for you to send"
                    : "Njia fills in the employer’s form and sends it"
              }
              checked={a.channels.forms}
              onChange={(v) =>
                patch({ channels: { ...a.channels, forms: v, submitForms: v } })
              }
            />
          </div>
        </div>
      )}
    </StepFrame>
  );
}

function Range({
  label,
  value,
  suffix,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  suffix: string;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between text-sm">
        <p className="font-medium text-fg">{label}</p>
        <span className="tabular-nums text-fg-muted">
          {value}
          {suffix}
        </span>
      </div>
      <Slider
        label={label}
        min={min}
        max={max}
        step={1}
        value={value}
        onValueChange={onChange}
      />
    </div>
  );
}

function ToggleRow({
  icon,
  title,
  body,
  checked,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-surface-1 p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-lg text-fg-muted">
        {icon}
      </span>
      <div className="flex-1">
        <p className="text-sm font-semibold text-fg">{title}</p>
        <p className="text-xs text-fg-muted">{body}</p>
      </div>
      <Switch label={title} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
