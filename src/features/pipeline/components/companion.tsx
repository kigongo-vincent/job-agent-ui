import { CheckCircle, PaperPlaneRight, Sparkle, X } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { toast } from "@/shared/lib/toast";
import { Button, Textarea } from "@/shared/ui";
import { helpAnswer, type AnswerTurn } from "../api/queries";
import type { FieldAnswer } from "../api/types";
import { fillForm } from "../model/extension";
import type { OpenQuestions } from "../model/use-autofill";

type Message = AnswerTurn & { answers?: FieldAnswer[]; placed?: boolean };
const brief = (label: string) => (label.length > 90 ? `${label.slice(0, 88).trimEnd()}…` : label);

/** A small chat beside the form: the user says what to answer, Njia asks for what's missing, and the answers go into their form. */
export function Companion({
  applicationId,
  open: { at, fields, ownWords },
  onPlaced,
  onClose,
}: {
  applicationId: string;
  open: OpenQuestions;
  /** The questions that now have an answer on the form. */
  onPlaced?: (labels: string[]) => void;
  onClose: () => void;
}) {
  const [chat, setChat] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const labelOf = (id: string) => fields.find((f) => f.id === id)?.label ?? "Their question";
  /** A question with several choices has an answer for each. */
  const grouped = (answers: FieldAnswer[]) =>
    [...new Set(answers.map((a) => a.id))].map((id) => ({
      id,
      label: labelOf(id),
      value: answers.filter((a) => a.id === id).map((a) => a.value).join(", "),
    }));

  const ask = useMutation({
    mutationFn: (turns: Message[]) =>
      helpAnswer(
        applicationId,
        fields,
        turns.slice(-20).map(({ by, text, answers }) => ({
          by,
          text: answers?.length
            ? `${text}\nAnswers given: ${grouped(answers).map((a) => `${a.label}: ${a.value}`).join("\n")}`
            : text,
        })),
        ownWords,
      ),
    onSuccess: ({ reply, answers }, turns) =>
      setChat([...turns, { by: "njia", text: reply, answers }]),
    onError: (e, turns) => {
      // Theirs to send again.
      setChat(turns.slice(0, -1));
      setText(turns.at(-1)?.text ?? "");
      toast.error("No answer", { body: e.message });
    },
  });
  const place = useMutation({
    mutationFn: async (n: number) => {
      const answers = chat[n]?.answers ?? [];
      const failed = await fillForm(at, answers);
      if (!failed) throw new Error("Their page has changed. Press Fill this page, then try again.");
      const labels = grouped(answers.filter((a) => !failed.includes(a.id))).map((a) => a.label);
      return { labels, failed: [...new Set(failed)].map(labelOf) };
    },
    onSuccess: ({ labels, failed }, n) => {
      if (labels.length > 0) onPlaced?.(labels);
      if (failed.length > 0)
        toast.error("Not everything went in", { body: `Answer on the form: ${failed.map(brief).join(", ")}` });
      else setChat((c) => c.map((m, i) => (i === n ? { ...m, placed: true } : m)));
    },
    onError: (e) => toast.error("Not in the form", { body: e.message }),
  });
  const say = () => {
    if (!text.trim() || ask.isPending) return;
    const turns: Message[] = [...chat, { by: "user", text: text.trim() }];
    setChat(turns);
    setText("");
    ask.mutate(turns);
  };

  useEffect(() => {
    // Newer Chrome returns a promise here, which React would take for a clean-up and crash on.
    void end.current?.scrollIntoView({ block: "end" });
  }, [chat.length, ask.isPending]);

  return (
    <section
      aria-label="Help with answers"
      className="absolute inset-x-2 bottom-2 top-16 z-10 flex flex-col overflow-hidden rounded-2xl bg-surface-1 ring-1 ring-surface-3 sm:left-auto sm:right-3 sm:w-96"
    >
      <header className="flex shrink-0 items-center gap-2 px-4 py-3">
        <Sparkle weight="fill" className="size-5 text-primary-ink" />
        <h3 className="flex-1 font-semibold text-fg">Help me answer</h3>
        <button
          type="button"
          aria-label="Close help"
          onClick={onClose}
          className="-mr-2 grid size-9 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg max-sm:size-11"
        >
          <X weight="regular" className="size-5" />
        </button>
      </header>

      <div aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-3 text-sm">
        {ownWords && (
          <p className="rounded-lg bg-warning-soft p-3 text-warning-fg">
            This employer doesn’t allow AI, so Njia can only help with choices here. Write the open questions, and answer their promise, yourself.
          </p>
        )}
        <div className="space-y-2 rounded-xl bg-surface-2 p-3.5">
          <p className="text-fg">Tell Njia what to say. One message can cover several of these:</p>
          <ul className="list-disc space-y-1 pl-4 text-fg-muted">
            {fields.map((f) => (
              <li key={f.id} className="break-words">{brief(f.label)}</li>
            ))}
          </ul>
        </div>
        {chat.map((m, n) => (
          <div
            key={n}
            className={cn(
              "w-fit max-w-[92%] space-y-3 whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 text-fg",
              m.by === "user" ? "ml-auto bg-primary-soft" : "bg-surface-2",
            )}
          >
            {m.text && <p>{m.text}</p>}
            {m.answers && m.answers.length > 0 && (
              <>
                <dl className="space-y-3 rounded-lg bg-surface-1 p-3">
                  {grouped(m.answers).map((a) => (
                    <div key={a.id} className="space-y-0.5">
                      <dt className="text-xs text-fg-muted">{brief(a.label)}</dt>
                      <dd>{a.value || "Yes"}</dd>
                    </div>
                  ))}
                </dl>
                <Button
                  size="sm"
                  onClick={() => place.mutate(n)}
                  disabled={place.isPending || m.placed}
                  loading={place.isPending && place.variables === n}
                  leading={m.placed ? <CheckCircle /> : undefined}
                >
                  {m.placed ? "In the form" : "Put in the form"}
                </Button>
              </>
            )}
          </div>
        ))}
        {ask.isPending && <p role="status" className="text-fg-muted">Thinking…</p>}
        <div ref={end} />
      </div>
      <form
        className="flex shrink-0 items-end gap-2 px-4 pb-4 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          say();
        }}
      >
        <Textarea
          aria-label="What to say"
          placeholder="For example: I can start in a month, and I’d rather not relocate"
          value={text}
          maxLength={3000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            say();
          }}
          className="min-h-20 flex-1"
        />
        <Button type="submit" aria-label="Send" disabled={!text.trim()} loading={ask.isPending} leading={<PaperPlaneRight weight="fill" />} />
      </form>
    </section>
  );
}
