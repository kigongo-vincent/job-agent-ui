import { zodResolver } from "@hookform/resolvers/zod";
import {
  Buildings,
  GraduationCap,
  PencilSimple,
  Plus,
  Trash,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  EducationModal,
  ExperienceModal,
  ImproveButton,
  newEducation,
  newExperience,
  period,
  upsert,
  useReadCv,
} from "@/features/profile";
import { Badge, Button, Field, Input, TagInput, Textarea } from "@/shared/ui";
import { useSaveProfile } from "../api/mutations";
import type { Education, Experience, Profile } from "../api/types";
import { StepFrame } from "../components/step-frame";
import { useParts } from "../model/use-parts";
import type { StepProps } from "./types";

const schema = z.object({
  fullName: z.string().trim().min(2, "Required"),
  headline: z.string().trim().min(2, "Required"),
  summary: z.string().trim().max(600, "Keep it under 600 characters"),
  email: z.email("Enter a valid email"),
  phone: z.string().trim().min(7, "Required"),
  city: z.string().trim().min(2, "Required"),
});
type Form = z.infer<typeof schema>;

const PARTS = ["about", "contact", "skills", "history"] as const;
const PART_FIELDS: Record<(typeof PARTS)[number], (keyof Form)[]> = {
  about: ["fullName", "headline", "summary"],
  contact: ["email", "phone", "city"],
  skills: [],
  history: [],
};

export function ProfileStep({ state, onDone, onBack }: StepProps) {
  const profile = state.profile as Profile; // guaranteed by the server once the CV step is done
  const save = useSaveProfile();
  const parts = useParts(PARTS, onBack);
  const [skills, setSkills] = useState(profile.skills.map((s) => s.name));
  const [experience, setExperience] = useState<Experience[]>(
    profile.experience,
  );
  const [education, setEducation] = useState<Education[]>(profile.education);
  const [editingExp, setEditingExp] = useState<Experience | null>(null);
  const [editingEdu, setEditingEdu] = useState<Education | null>(null);
  const {
    register,
    handleSubmit,
    trigger,
    formState,
    reset,
    getValues,
    setValue,
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: profile.fullName,
      headline: profile.headline,
      summary: profile.summary,
      email: profile.email,
      phone: profile.phone,
      city: profile.city,
    },
  });
  const e = formState.errors;
  // The upload goes through even when reading it failed, so offer another try.
  const readCv = useReadCv();
  const unread =
    profile.source === "cv" &&
    !readCv.isSuccess &&
    !profile.experience.length &&
    !profile.education.length &&
    !profile.skills.length;
  const readAgain = () =>
    readCv.mutate(undefined, {
      onSuccess: (p) => {
        reset({
          fullName: p.fullName,
          headline: p.headline,
          summary: p.summary.slice(0, 600),
          email: p.email,
          phone: p.phone,
          city: p.city,
        });
        setSkills(p.skills.map((s) => s.name));
        setExperience(p.experience);
        setEducation(p.education);
      },
    });
  const source = unread
    ? "Not read yet"
    : profile.source === "cv"
      ? "Read from your CV"
      : "Built from your answers";

  const copy = {
    about: {
      title: "Is this you?",
      description: (
        <>
          Fix anything that's off. The agent only uses details you confirm.{" "}
          <Badge className="ml-1">{source}</Badge>
        </>
      ),
    },
    contact: {
      title: "Contact details",
      description: "Shown on your CV and used in applications.",
    },
    skills: {
      title: "Your skills",
      description:
        "Add what’s missing, and remove anything you would not want to be asked about in an interview.",
    },
    history: {
      title: "Experience and education",
      description: "Tap an entry to fix it, or add what’s missing.",
    },
  }[parts.part];

  return (
    <StepFrame
      step="profile"
      partKey={parts.part}
      part={parts}
      {...copy}
      onBack={parts.back}
      loading={save.isPending}
      primaryLabel={parts.isLast ? "Confirm profile" : "Continue"}
      onSubmit={async (ev) => {
        ev.preventDefault();
        if (!(await trigger(PART_FIELDS[parts.part]))) return;
        if (!parts.isLast) return parts.next();
        handleSubmit((v) =>
          save.mutate(
            {
              ...(readCv.data ?? profile),
              ...v,
              skills: skills.map(
                (name) =>
                  (readCv.data ?? profile).skills.find(
                    (s) => s.name === name,
                  ) ?? {
                    name,
                    years: null,
                  },
              ),
              experience,
              education,
            },
            { onSuccess: onDone },
          ),
        )();
      }}
      error={save.error?.message ?? readCv.error?.message ?? null}
    >
      {parts.part === "about" && (
        <>
          {unread && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-3.5">
              <p className="text-sm text-warning-fg">
                We couldn’t read your CV. Try again, or fill this in yourself.
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={readCv.isPending}
                onClick={readAgain}
              >
                Try again
              </Button>
            </div>
          )}
          <Field label="Full name" error={e.fullName?.message}>
            <Input {...register("fullName")} />
          </Field>
          <Field label="Headline" error={e.headline?.message}>
            <Input {...register("headline")} />
          </Field>
          <Field label="Summary" optional error={e.summary?.message}>
            <Textarea rows={3} {...register("summary")} />
          </Field>
          <ImproveButton
            ask={() => ({
              part: "summary",
              headline: getValues("headline"),
              summary: getValues("summary"),
              skills: skills.map((name) => ({ name, years: null })),
              experience,
            })}
            onImproved={({ summary }) =>
              setValue("summary", summary.slice(0, 600), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </>
      )}
      {parts.part === "contact" && (
        <>
          <Field label="Email" error={e.email?.message}>
            <Input type="email" {...register("email")} />
          </Field>
          <Field label="Phone" error={e.phone?.message}>
            <Input type="tel" {...register("phone")} />
          </Field>
          <Field label="City" error={e.city?.message}>
            <Input {...register("city")} />
          </Field>
        </>
      )}
      {parts.part === "skills" && (
        <TagInput
          value={skills}
          onChange={setSkills}
          placeholder="Add a skill"
        />
      )}
      {parts.part === "history" && (
        <div className="space-y-5">
          <RowList
            label="Experience"
            icon={<Buildings />}
            empty="No work history yet. Internships and projects count too."
            rows={experience.map((x) => ({
              id: x.id,
              primary: x.title,
              secondary: [x.company, period(x.start, x.end)]
                .filter(Boolean)
                .join(" · "),
            }))}
            addLabel="Add role"
            onAdd={() => setEditingExp(newExperience())}
            onEdit={(id) =>
              setEditingExp(experience.find((x) => x.id === id) ?? null)
            }
            onRemove={(id) =>
              setExperience((xs) => xs.filter((x) => x.id !== id))
            }
          />
          <RowList
            label="Education"
            icon={<GraduationCap />}
            empty="No education entries found."
            rows={education.map((x) => ({
              id: x.id,
              primary: x.degree,
              secondary: [x.school, period(x.start, x.end)]
                .filter(Boolean)
                .join(" · "),
            }))}
            addLabel="Add education"
            onAdd={() => setEditingEdu(newEducation())}
            onEdit={(id) =>
              setEditingEdu(education.find((x) => x.id === id) ?? null)
            }
            onRemove={(id) =>
              setEducation((xs) => xs.filter((x) => x.id !== id))
            }
          />
          {editingExp && (
            <ExperienceModal
              key={editingExp.id}
              value={editingExp}
              onClose={() => setEditingExp(null)}
              onSave={(x) => setExperience((xs) => upsert(xs, x))}
            />
          )}
          {editingEdu && (
            <EducationModal
              key={editingEdu.id}
              value={editingEdu}
              onClose={() => setEditingEdu(null)}
              onSave={(x) => setEducation((xs) => upsert(xs, x))}
            />
          )}
        </div>
      )}
    </StepFrame>
  );
}

type Row = { id: string; primary: string; secondary: string };
type RowListProps = {
  label: string;
  icon: ReactNode;
  rows: Row[];
  empty: string;
  addLabel: string;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
};

function RowList({
  label,
  icon,
  rows,
  empty,
  addLabel,
  onAdd,
  onEdit,
  onRemove,
}: RowListProps) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-fg-subtle">
          {label}
        </h2>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          leading={<Plus />}
          onClick={onAdd}
        >
          {addLabel}
        </Button>
      </div>
      {rows.length === 0 && <p className="text-sm text-fg-muted">{empty}</p>}
      <ul className="space-y-1.5">
        <AnimatePresence initial={false}>
          {rows.map((r) => (
            <motion.li
              key={r.id}
              layout
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-1 rounded-lg bg-surface-1 p-2.5"
            >
              <button
                type="button"
                onClick={() => onEdit(r.id)}
                aria-label={`Edit ${r.primary}`}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-fg-muted">
                  {icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">
                    {r.primary}
                  </span>
                  <span className="block truncate text-xs text-fg-muted">
                    {r.secondary}
                  </span>
                </span>
                <PencilSimple className="size-4 shrink-0 text-fg-subtle" />
              </button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remove ${r.primary}`}
                onClick={() => onRemove(r.id)}
              >
                <Trash className="size-4" />
              </Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
