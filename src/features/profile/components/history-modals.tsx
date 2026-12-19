import { useState } from "react";
import type { Education, Experience } from "@/features/onboarding";
import { ImproveButton } from "./improve-button";
import { Button, Field, Input, Modal, Textarea } from "@/shared/ui";

function Dates({
  start,
  end,
  onStart,
  onEnd,
}: {
  start: string;
  end: string | null;
  onStart: (v: string) => void;
  onEnd: (v: string | null) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Started">
        <Input
          type="month"
          value={start}
          onChange={(e) => onStart(e.target.value)}
        />
      </Field>
      <Field
        label="Ended"
        hint={end === null ? "Leave empty if you’re still here." : undefined}
      >
        <Input
          type="month"
          value={end ?? ""}
          onChange={(e) => onEnd(e.target.value || null)}
        />
      </Field>
    </div>
  );
}

function ModalActions({
  onCancel,
  disabled,
  isNew,
}: {
  onCancel: () => void;
  disabled: boolean;
  isNew: boolean;
}) {
  return (
    <div className="form-actions">
      <Button type="button" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={disabled}>
        {isNew ? "Add" : "Done"}
      </Button>
    </div>
  );
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((b) => b.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);

/** Adds or edits a job. Opened from a form too, so submitting stays inside the modal. */
export function ExperienceModal({
  value,
  onClose,
  onSave,
}: {
  value: Experience;
  onClose: () => void;
  onSave: (x: Experience) => void;
}) {
  const [x, setX] = useState(value);
  const [bullets, setBullets] = useState(value.highlights.join("\n"));
  const isNew = !value.title;
  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? "Add a role" : "Edit role"}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSave({
            ...x,
            highlights: lines(bullets),
          });
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title">
            <Input
              value={x.title}
              onChange={(e) => setX({ ...x, title: e.target.value })}
              autoFocus
            />
          </Field>
          <Field label="Company">
            <Input
              value={x.company}
              onChange={(e) => setX({ ...x, company: e.target.value })}
            />
          </Field>
        </div>
        <Dates
          start={x.start}
          end={x.end}
          onStart={(start) => setX({ ...x, start })}
          onEnd={(end) => setX({ ...x, end })}
        />
        <Field
          label="Highlights"
          hint="One per line. Results and numbers work best."
          optional
        >
          <Textarea
            value={bullets}
            onChange={(e) => setBullets(e.target.value)}
            placeholder={"Cut payment failures by 30%\nLed a team of 4"}
          />
        </Field>
        <ImproveButton
          ask={() => ({
            part: "highlights",
            experience: [{ ...x, highlights: lines(bullets) }],
          })}
          disabled={!bullets.trim()}
          onImproved={({ highlights }) => setBullets(highlights.join("\n"))}
        />
        <ModalActions
          onCancel={onClose}
          disabled={!x.title.trim() || !x.company.trim() || !x.start}
          isNew={isNew}
        />
      </form>
    </Modal>
  );
}

export function EducationModal({
  value,
  onClose,
  onSave,
}: {
  value: Education;
  onClose: () => void;
  onSave: (x: Education) => void;
}) {
  const [x, setX] = useState(value);
  const isNew = !value.school;
  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? "Add education" : "Edit education"}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSave(x);
          onClose();
        }}
      >
        <Field label="Qualification">
          <Input
            value={x.degree}
            onChange={(e) => setX({ ...x, degree: e.target.value })}
            placeholder="BSc Computer Science"
            autoFocus
          />
        </Field>
        <Field label="School">
          <Input
            value={x.school}
            onChange={(e) => setX({ ...x, school: e.target.value })}
            placeholder="Makerere University"
          />
        </Field>
        <Dates
          start={x.start}
          end={x.end}
          onStart={(start) => setX({ ...x, start })}
          onEnd={(end) => setX({ ...x, end })}
        />
        <ModalActions
          onCancel={onClose}
          disabled={!x.degree.trim() || !x.school.trim() || !x.start}
          isNew={isNew}
        />
      </form>
    </Modal>
  );
}
