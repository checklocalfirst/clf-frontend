"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { updateListing } from "@/lib/listing/owner";
import { useFormDraft } from "@/lib/useFormDraft";
import { useFormSubmit } from "@/lib/useFormSubmit";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/** The API wants this many characters before a listing can be submitted (PLAN §10.2). */
const MIN_LENGTH = 120;

const QUESTIONS = [
  { key: "offer", label: "What do you sell or offer?", placeholder: "Vintage furniture and handmade gifts" },
  { key: "customers", label: "Who comes to you?", placeholder: "People furnishing a first place" },
  { key: "different", label: "What makes you different?", placeholder: "I refinish every piece myself" },
] as const;

type Answers = Record<(typeof QUESTIONS)[number]["key"], string>;

const FIELDS = Object.fromEntries(QUESTIONS.map((q) => [q.key, { label: q.label, id: `about_${q.key}` }])) as Record<
  keyof Answers,
  { label: string; id: string }
>;

/** The answers as one description, a sentence each. Our team polishes it before it's live. */
export function describe(answers: Answers): string {
  return QUESTIONS.map((q) => answers[q.key].trim())
    .filter(Boolean)
    .map((answer) => (/[.!?]$/.test(answer) ? answer : `${answer}.`))
    .join(" ");
}

/** "About your business" for an owner who hasn't written anything yet: three small boxes, not one big one. */
export default function AboutQuestions() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  const [answers, setAnswers] = useState<Answers>({ offer: "", customers: "", different: "" });
  const draft = useFormDraft(`about:${listing.slug}`, answers, (saved) => setAnswers((a) => ({ ...a, ...saved })));
  const form = useFormSubmit({ fields: FIELDS });

  const submit = form.handleSubmit(async () => {
    const description = describe(answers);
    if (description.length < MIN_LENGTH) {
      const blank = QUESTIONS.find((q) => !answers[q.key].trim());
      throw ApiError.validation(
        blank
          ? { [blank.key]: "Add a sentence here, so we have enough to work with." }
          : { different: "Add one more sentence, so we have enough to work with." }
      );
    }
    await updateListing(token, listing.slug, { description });
    draft.clear();
    await finish();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {QUESTIONS.map((q) => (
        <FormField
          key={q.key}
          as="textarea"
          label={q.label}
          {...form.field(q.key)}
          rows={3}
          placeholder={q.placeholder}
          value={answers[q.key]}
          onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
        />
      ))}
      <StepActions label="Continue" busy={form.submitting} secondary={{ label: "Skip for now", href: nextHref }} backHref={backHref} />
    </form>
  );
}
