"use client";

import { SOMETHING_ELSE, togglePick, type Answer, type Answers, type Question } from "@/lib/pilotSurvey/questions";

interface Props {
  question: Question;
  number: number | null;
  answers: Answers;
  onChange: (changes: Partial<Answers>) => void;
}

const RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function QuestionField({ question, number, answers, onChange }: Props) {
  const help = question.help ? `${question.id}-help` : undefined;
  return (
    <fieldset className={question.follows === "boxed" ? "boxed" : undefined} aria-describedby={help}>
      <legend>
        {number && `${number}. `}
        {question.label}
      </legend>
      {question.help && (
        <p className="help" id={help}>
          {question.help}
        </p>
      )}
      <Control question={question} answers={answers} onChange={onChange} />
    </fieldset>
  );
}

function Control({ question, answers, onChange }: Omit<Props, "number">) {
  const { id, label } = question;
  const value = answers[id];
  const text = (key: string) => String(answers[key] ?? "");

  if (question.kind === "text") {
    return (
      <>
        <textarea aria-label={label} maxLength={5000} value={text(id)} onChange={(e) => onChange({ [id]: e.target.value })} />
        {question.permission && (
          <label className="tick">
            <input
              type="checkbox"
              checked={answers[`${id}_ok`] === true}
              onChange={(e) => onChange({ [`${id}_ok`]: e.target.checked })}
            />
            <span>{question.permission}</span>
          </label>
        )}
      </>
    );
  }

  const line = (key: string, name: string) => (
    <input key={key} type="text" aria-label={name} maxLength={500} value={text(key)} onChange={(e) => onChange({ [key]: e.target.value })} />
  );
  if (question.kind === "three") return <>{[1, 2, 3].map((n) => line(`${id}${n}`, `Change number ${n}`))}</>;
  if (question.kind === "price") {
    return (
      <div className="price">
        ${" "}
        <input
          type="text"
          inputMode="decimal"
          aria-label="Fair price per month in dollars"
          maxLength={20}
          value={text(id)}
          onChange={(e) => onChange({ [id]: e.target.value })}
        />{" "}
        a month
      </div>
    );
  }

  // Tapping the picked answer again takes it back.
  const pickOne = (option: Answer) => onChange({ [id]: value === option ? undefined : option });
  const button = (option: string | number, pressed: boolean, onClick: () => void) => (
    <button key={option} type="button" aria-pressed={pressed} onClick={onClick}>
      {option}
    </button>
  );
  if (question.kind === "rating") {
    return (
      <>
        <div className="options ratings">{RATINGS.map((n) => button(n, value === n, () => pickOne(n)))}</div>
        <div className="ends">
          <span>1 = really hard</span>
          <span>10 = really easy</span>
        </div>
      </>
    );
  }

  const className = `options${question.twoColumns ? " columns" : ""}`;
  if (question.kind === "choice") {
    return <div className={className}>{question.options.map((option) => button(option, value === option, () => pickOne(option)))}</div>;
  }
  const picked = Array.isArray(value) ? value : [];
  return (
    <>
      <div className={className}>
        {question.options.map((option) =>
          button(option, picked.includes(option), () => onChange({ [id]: togglePick(question, picked, option) }))
        )}
      </div>
      {picked.includes(SOMETHING_ELSE) && line(`${id}_other`, SOMETHING_ELSE)}
    </>
  );
}
