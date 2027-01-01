"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { sendSurvey, type SurveyView } from "@/lib/pilotSurvey/api";
import { answersToSend, PARTS, partCards, type Answers } from "@/lib/pilotSurvey/questions";
import { useFormDraft } from "@/lib/useFormDraft";
import QuestionField from "./QuestionField";

interface Progress extends Record<string, unknown> {
  answers: Answers;
  part: number;
}

/** The four parts, one at a time. Nothing is sent until the last button; until then it's kept in this tab. */
export default function SurveyForm({ token, view, email }: { token: string; view: SurveyView; email: string }) {
  const [progress, setProgress] = useState<Progress>({ answers: {}, part: 0 });
  const { answers, part } = progress;
  const draft = useFormDraft(`pilot-survey-${token.split(".")[0]}`, progress, (saved) =>
    setProgress((now) => ({ ...now, ...saved, part: Math.min(saved.part ?? 0, PARTS.length - 1) }))
  );
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  // Each new part starts at its heading, for eyes and for screen readers.
  const showTop = useRef(false);
  useEffect(() => {
    if (!showTop.current) return;
    showTop.current = false;
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [part, sent]);

  const change = (changes: Partial<Answers>) => {
    setError(null);
    setProgress((now) => ({ ...now, answers: { ...now.answers, ...changes } as Answers }));
  };
  const goTo = (next: number) => {
    showTop.current = true;
    setError(null);
    setProgress((now) => ({ ...now, part: next }));
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (part < PARTS.length - 1) return goTo(part + 1);
    const toSend = answersToSend(answers);
    if (Object.keys(toSend).length === 0) return setError("Please answer at least one question before you send it.");
    setSending(true);
    setError(null);
    try {
      await sendSurvey(token, toSend);
      draft.clear();
      showTop.current = true;
      setSent(true);
    } catch (err) {
      const reason = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setError(`${reason} Your answers are still here.`);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="card done">
        <h1 ref={top} tabIndex={-1}>
          Thank you so much for your feedback!
        </h1>
        <p>
          I&apos;ll be reading every answer and making changes as soon as possible. In the meantime, feel free to reach
          out if there&apos;s anything else I can do to improve this site!
        </p>
        <p>Tessa</p>
        <div className="acts">
          <a className="go" href={`mailto:${email}?subject=Check%20Local%20First%20feedback`}>
            Email me
          </a>
          <span>{email}</span>
        </div>
      </div>
    );
  }

  const isLast = part === PARTS.length - 1;
  return (
    <>
      {part === 0 && (
        <div className="intro">
          <h1>Help me make this better</h1>
          {view.already_sent && (
            <p className="again">
              I already have answers from {view.business_name}, thank you! If you thought of something else, add just that
              here.
            </p>
          )}
          <p>Please be nitpicky! Tiny annoyances count. Skip anything that doesn&apos;t apply to you.</p>
          <p>A lot has changed in the last couple of weeks, so take a quick look around first:</p>
          <div className="acts">
            <a className="out" href={`/businesses/${view.business_slug}`} target="_blank" rel="noopener">
              See my listing
            </a>
            <a className="out" href="/dashboard" target="_blank" rel="noopener">
              Open my dashboard
            </a>
          </div>
        </div>
      )}
      <div className="progress">
        <span>
          Part {part + 1} of {PARTS.length}
        </span>
        <div className="track" aria-hidden="true">
          {PARTS.map(({ title }, i) => (
            <i key={title} className={i <= part ? "on" : ""} />
          ))}
        </div>
      </div>
      <form onSubmit={onSubmit}>
        <h2 ref={top} tabIndex={-1}>
          {PARTS[part].title}
        </h2>
        {partCards(part, answers).map((card) => (
          <div key={card[0].question.id} className="card questions">
            {card.map(({ question, number }) => (
              <QuestionField key={question.id} question={question} number={number} answers={answers} onChange={change} />
            ))}
          </div>
        ))}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="acts">
          {part > 0 && (
            <button type="button" className="out" disabled={sending} onClick={() => goTo(part - 1)}>
              Back
            </button>
          )}
          <button className="go" disabled={sending}>
            {sending ? "Sending…" : isLast ? "Send my feedback" : "Next"}
          </button>
        </div>
      </form>
    </>
  );
}
