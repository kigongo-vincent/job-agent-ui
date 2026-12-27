import { CheckCircle, MagnifyingGlass, PaperPlaneRight, Sparkle, X } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { toast } from "@/shared/lib/toast";
import { Button, Chip, Textarea } from "@/shared/ui";
import { helpAnswer, keepSentAnswers, lookUp, type AnswerTurn } from "../api/queries";
import type { FieldAnswer } from "../api/types";
import { fillForm, watchForm } from "../model/extension";
import type { OpenQuestions } from "../model/use-autofill";

type Message = AnswerTurn & {
  answers?: FieldAnswer[];
  placed?: boolean;
  /** Never sent to the AI. */
  own?: boolean;
  /** Asked of the web, or found there. */
  search?: boolean;
  /** The question it answers. */
  about?: string;
};
const brief = (label: string) => (label.length > 90 ? `${label.slice(0, 88).trimEnd()}…` : label);

/** "Check for me how this school ranks" is a request, never an answer. */
const ASKS_TO_LOOK =
  /^((please|kindly|njia|can you|could you|help me)[,\s]+)*(check|look (it |this |that )?up|look for|search (for|the|online|on)|find (out|me))\b/i;

type Field = OpenQuestions["fields"][number];
/** More than this are easier to type than to look through. */
const MAX_CHOICES = 8;
const choicesOf = (f?: Field) =>
  f?.kind === "tick" ? ["Yes"] : f?.options && f.options.length <= MAX_CHOICES ? f.options : [];

/** The user's own words as an answer, or null when they aren't one of the options. */
function answerAsSaid(f: Field, said: string): FieldAnswer | null {
  if (f.kind === "tick") return /^y/i.test(said) ? { id: f.id, kind: "tick", value: "yes" } : null;
  if (!f.options?.length) return { id: f.id, kind: f.kind ?? "text", value: said, loose: f.kind === "combo" };
  const n = f.options.findIndex((o) => o.trim().toLowerCase() === said.toLowerCase());
  if (n < 0) return null;
  return { id: f.id, kind: f.kind === "combo" ? "combo" : "choice", value: f.options[n], ref: f.refs?.[n] };
}

/** Whether a question is still unanswered on the form. The user may have done it there. */
async function stillEmpty(at: OpenQuestions["at"], id: string) {
  const seen = await watchForm(at, [id]).catch(() => null);
  const pages = seen?.find((g) => g.tabId === at.tabId)?.pages ?? [];
  return pages.length === 0 || pages.some((p) => p.blank !== 0);
}

/**
 * A small chat beside the form. Njia asks for each missing answer in turn and
 * puts it in their form. After that, or when nothing is missing, the user can
 * say what to change.
 */
export function Companion({
  applicationId,
  open: { at, fields, ownWords, missing, asSaid, byHand },
  onPlaced,
  onClose,
}: {
  applicationId: string;
  open: OpenQuestions;
  /** The questions that now have an answer on the form. */
  onPlaced?: (labels: string[]) => void;
  onClose: () => void;
}) {
  const labelOf = (id: string) => fields.find((f) => f.id === id)?.label ?? "Their question";
  const question = (id: string): Message => ({ by: "njia", text: labelOf(id), own: asSaid.includes(id) });
  const [chat, setChat] = useState<Message[]>([]);
  /** What's still to ask, the current question first. */
  const [queue, setQueue] = useState(missing);
  const [looked, setLooked] = useState(missing.length === 0);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const current = looked ? fields.find((f) => f.id === queue[0]) : undefined;
  const own = !!current && asSaid.includes(current.id);
  /** A question with several choices has an answer for each. */
  const grouped = (answers: FieldAnswer[]) =>
    [...new Set(answers.map((a) => a.id))].map((id) => ({
      id,
      label: labelOf(id),
      value: answers
        .filter((a) => a.id === id)
        .map((a) => a.value)
        .join(", "),
    }));

  /** The questions from the nth on, less those answered on the form by now. */
  const leftFrom = async (n: number) => {
    for (; n < queue.length; n++) if (await stillEmpty(at, queue[n]!)) return queue.slice(n);
    return [];
  };
  const goOn = (rest: string[]) => {
    setQueue(rest);
    setChat((c) => [...c, ...rest.slice(0, 1).map(question)]);
  };
  const next = useMutation({ mutationFn: () => leftFrom(1), onSuccess: goOn });
  // This may have been closed and opened again, with some answered in between.
  useEffect(() => {
    if (looked) return;
    let closed = false;
    void leftFrom(0).then((rest) => {
      if (closed) return;
      setLooked(true);
      goOn(rest);
    });
    return () => void (closed = true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const place = useMutation({
    mutationFn: async ({ answers }: { n: number; answers: FieldAnswer[] }) => {
      const failed = await fillForm(at, answers);
      if (!failed) throw new Error("Their page has changed. Press Fill this page, then try again.");
      const placed = grouped(answers.filter((a) => !failed.includes(a.id)));
      return { placed, failed: [...new Set(failed)].map(labelOf) };
    },
    onSuccess: ({ placed, failed }, { n }) => {
      if (placed.length > 0) {
        onPlaced?.(placed.map((a) => a.label));
        // Kept now, so it isn't asked again even if this form is never sent.
        keepSentAnswers(
          applicationId,
          placed.map((a) => ({ label: a.label, kind: fields.find((f) => f.id === a.id)?.kind ?? "text", value: a.value })),
          ownWords,
        ).catch(() => undefined);
      }
      if (failed.length > 0)
        toast.error("Not everything went in", { body: `Answer on the form: ${failed.map(brief).join(", ")}` });
      else setChat((c) => c.map((m, i) => (i === n ? { ...m, placed: true } : m)));
      if (placed.some((a) => a.id === current?.id)) next.mutate();
    },
    onError: (e) => toast.error("Not in the form", { body: e.message }),
  });
  const ask = useMutation({
    mutationFn: (turns: Message[]) =>
      helpAnswer(
        applicationId,
        current ? [current] : fields,
        turns
          .filter((t) => !t.own)
          .slice(-20)
          .map(({ by, text, answers }) => ({
            by,
            text: answers?.length
              ? `${text}\nAnswers given: ${grouped(answers)
                  .map((a) => `${a.label}: ${a.value}`)
                  .join("\n")}`
              : text,
          })),
        ownWords,
      ),
    onSuccess: ({ reply, answers }, turns) => {
      setChat([...turns, { by: "njia", text: reply, answers }]);
      // Longer answers are Njia's wording, so the user reads those first.
      const looked = turns.at(-1)?.search;
      if (current && current.kind !== "long" && !looked && answers.length > 0)
        place.mutate({ n: turns.length, answers });
    },
    onError: (e, turns) => {
      toast.error("No answer", { body: e.message });
      if (turns.at(-1)?.by !== "user") return;
      // Theirs to send again.
      setChat(turns.slice(0, -1));
      setText(turns.at(-1)?.text ?? "");
    },
  });
  const look = useMutation({
    mutationFn: (turns: Message[]) =>
      lookUp(
        applicationId,
        current?.label ?? "",
        turns
          .filter((t) => t.search)
          .slice(-6)
          .map(({ by, text }) => ({ by, text })),
      ),
    onSuccess: ({ found }, asked) => {
      const turns: Message[] = [...asked, { by: "njia", text: found, own, search: true, about: current?.id }];
      setChat(turns);
      // Theirs to write when AI has no business with it.
      if (!own) ask.mutate(turns);
    },
    onError: (e, turns) => {
      setChat(turns.slice(0, -1));
      setText(turns.at(-1)?.text ?? "");
      toast.error("Not looked up", { body: e.message });
    },
  });
  const busy = !looked || look.isPending || ask.isPending || place.isPending || next.isPending;
  const search = (request: string) => {
    if (busy) return;
    const turns: Message[] = [
      ...chat,
      { by: "user", text: request.trim() || "Look this up for me", own, search: true },
    ];
    setChat(turns);
    setText("");
    look.mutate(turns);
  };
  const say = (said: string) => {
    if (!said.trim() || busy) return;
    if (ASKS_TO_LOOK.test(said.trim())) return search(said);
    if (current && own) {
      const answer = answerAsSaid(current, said.trim());
      if (!answer)
        return void toast.error("Pick one of their options", { body: current.options?.slice(0, 8).join(", ") });
      setChat([...chat, { by: "user", text: said.trim(), own, about: current.id }]);
      setText("");
      return place.mutate({ n: chat.length, answers: [answer] });
    }
    const turns: Message[] = [...chat, { by: "user", text: said.trim() }];
    setChat(turns);
    setText("");
    ask.mutate(turns);
  };
  /** Goes back to a question, with what the user said before to start from. */
  const change = (m: Message) => {
    if (!m.about || busy) return;
    const id = m.about;
    setQueue((q) => [id, ...q.filter((x) => x !== id)]);
    setChat((c) => [...c, question(id)]);
    setText(m.text);
  };
  /** What was found, when it can go straight into a field for text. Not on a form that bans AI. */
  const foundFor = (m: Message): FieldAnswer | null => {
    const f = fields.find((x) => x.id === m.about);
    if (!f || !m.search || m.by !== "njia" || ownWords || (f.kind !== "long" && f.kind !== "text")) return null;
    return { id: f.id, kind: f.kind, value: f.max ? m.text.slice(0, f.max) : m.text };
  };
  const skip = () => {
    if (current) setSkipped((s) => [...s, current.label]);
    next.mutate();
  };
  const theirs = [...byHand, ...skipped];

  useEffect(() => {
    // Newer Chrome returns a promise here, which React would take for a clean-up and crash on.
    void end.current?.scrollIntoView({ block: "end" });
  }, [chat.length, busy, queue.length]);

  return (
    <section
      aria-label="Help with answers"
      className="absolute inset-x-2 bottom-2 top-16 z-10 flex flex-col overflow-hidden rounded-2xl bg-surface-1 ring-1 ring-surface-3 sm:left-auto sm:right-3 sm:w-96"
    >
      <header className="flex shrink-0 items-center gap-2 px-4 py-3">
        <Sparkle weight="fill" className="size-5 text-primary-ink" />
        <h3 className="flex-1 font-semibold text-fg">Help me answer</h3>
        {current && missing.length > 1 && (
          <span className="text-sm tabular-nums text-fg-muted">
            {missing.length - queue.length + 1} of {missing.length}
          </span>
        )}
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
            This employer doesn’t allow AI, so Njia only asks and looks things up. What you write goes in exactly as you
            put it.
          </p>
        )}
        {missing.length > 0 ? (
          <p className="text-fg-muted">
            Their form needs {missing.length === 1 ? "one more answer" : `${missing.length} more answers`}.
            {asSaid.length === 0 && " A rough one is fine."}
          </p>
        ) : (
          <div className="space-y-2 rounded-xl bg-surface-2 p-3.5">
            <p className="text-fg">Tell Njia what to say. One message can cover several of these:</p>
            <ul className="list-disc space-y-1 pl-4 text-fg-muted">
              {fields.map((f) => (
                <li key={f.id} className="break-words">
                  {brief(f.label)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {chat.map((m, n) => {
          const found = foundFor(m);
          return (
            <div
              key={n}
              className={cn(
                "w-fit max-w-[92%] space-y-3 whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 text-fg",
                m.by === "user" ? "ml-auto bg-primary-soft" : "bg-surface-2",
              )}
            >
              {m.text && <p>{m.text}</p>}
              {m.own && m.placed && (
                <p className="flex items-center gap-1.5 text-xs text-fg-muted">
                  <CheckCircle className="size-3.5" /> In the form
                  {m.about && (
                    <Button size="sm" variant="ghost" onClick={() => change(m)} disabled={busy}>
                      Change it
                    </Button>
                  )}
                </p>
              )}
              {found && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => place.mutate({ n, answers: [found] })}
                  disabled={busy || m.placed}
                  leading={m.placed ? <CheckCircle /> : undefined}
                >
                  {m.placed ? "In the form" : "Put in the form"}
                </Button>
              )}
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
                    onClick={() => place.mutate({ n, answers: m.answers ?? [] })}
                    disabled={busy || m.placed}
                    loading={place.isPending && place.variables.n === n}
                    leading={m.placed ? <CheckCircle /> : undefined}
                  >
                    {m.placed ? "In the form" : "Put in the form"}
                  </Button>
                </>
              )}
            </div>
          );
        })}
        {ask.isPending && (
          <p role="status" className="text-fg-muted">
            Thinking…
          </p>
        )}
        {look.isPending && (
          <p role="status" className="text-fg-muted">
            Searching the web…
          </p>
        )}
        {!looked && (
          <p role="status" className="text-fg-muted">
            Checking what’s left…
          </p>
        )}
        {current && !busy && (
          <div className="flex flex-wrap items-center gap-2">
            {own && !current.options?.length && current.kind !== "tick" && (
              <p className="w-full text-xs text-fg-muted">
                Goes in exactly as you write it. To have Njia search first, start with “check”.
              </p>
            )}
            {choicesOf(current).map((o) => (
              <Chip key={o} onToggle={() => say(o)} className="h-auto min-h-8 py-1.5 text-left">
                {o}
              </Chip>
            ))}
            {current.kind !== "tick" && !(own && current.options?.length) && (
              <Button size="sm" variant="ghost" onClick={() => search(text)} leading={<MagnifyingGlass />}>
                Look it up
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={skip}>
              Skip
            </Button>
          </div>
        )}
        {missing.length > 0 && queue.length === 0 && !busy && (
          <div className="space-y-3 rounded-xl bg-surface-2 p-3.5 text-fg">
            <p>
              {theirs.length > 0
                ? `That’s all from me. Answer these on the form yourself: ${theirs.map(brief).join(", ")}.`
                : "That’s everything they need. Check the form before it’s sent."}
            </p>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        )}
        <div ref={end} />
      </div>
      <form
        className={cn("flex shrink-0 gap-2 px-4 pb-4 pt-1", own ? "flex-col" : "items-end")}
        onSubmit={(e) => {
          e.preventDefault();
          say(text);
        }}
      >
        <Textarea
          aria-label="What to say"
          placeholder={current ? "Your answer" : "For example: I can start in a month, and I’d rather not relocate"}
          value={text}
          maxLength={own ? current.max || 10_000 : 3000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            say(text);
          }}
          className={cn("min-h-20", !own && "flex-1")}
        />
        <Button
          type="submit"
          aria-label={own ? undefined : "Send"}
          disabled={!text.trim() || busy}
          loading={ask.isPending}
          leading={own ? undefined : <PaperPlaneRight weight="fill" />}
        >
          {own && (ASKS_TO_LOOK.test(text.trim()) ? "Look it up" : "Put in the form")}
        </Button>
      </form>
    </section>
  );
}
