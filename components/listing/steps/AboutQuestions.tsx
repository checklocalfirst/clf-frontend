"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { isBuilding } from "@/lib/listing/steps";
import { updateListing } from "@/lib/listing/owner";
import { useFormDraft } from "@/lib/useFormDraft";
import { useFormSubmit } from "@/lib/useFormSubmit";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

export const QUESTIONS = [
  { key: "offer", label: "What do you sell or offer?", placeholder: "Vintage furniture and handmade gifts" },
  { key: "customers", label: "Who comes to you?", placeholder: "People furnishing a first place" },
  { key: "different", label: "What makes you different?", placeholder: "I refinish every piece myself" },
  { key: "moreBusiness", label: "Anything else you want people to know about your business? (optional)", placeholder: "We're dog friendly, and there's parking out back" },
] as const;

const OWNER_QUESTIONS = [
  { key: "started", label: "Why did you start your business?", placeholder: "I started refinishing dressers in my garage" },
  { key: "favorite", label: "What's your favorite part of what you do?", placeholder: "Seeing a piece in its new home" },
  { key: "outside", label: "What do you do when you're not working?", placeholder: "Hiking with my dog, and hunting for estate sales" },
  { key: "more", label: "Anything else you want people to know about you? (optional)", placeholder: "I grew up in Reno, and my kids help out on Saturdays" },
] as const;

type Question = (typeof QUESTIONS)[number] | (typeof OWNER_QUESTIONS)[number];
type Answers = Record<Question["key"], string>;
const BLANK: Answers = { offer: "", customers: "", different: "", moreBusiness: "", started: "", favorite: "", outside: "", more: "" };

const FIELDS = {
  description: { label: "About your business", id: "about_description" },
  ...(Object.fromEntries(
    [...QUESTIONS, ...OWNER_QUESTIONS].map((q) => [q.key, { label: q.label, id: `about_${q.key}` }])
  ) as Record<keyof Answers, { label: string; id: string }>),
  about_owner: { label: "Meet the owner", id: "about_owner_story" },
};

/** The answers as one piece of writing, a sentence each. Our team polishes it before it's live. */
export function describe(questions: readonly Question[], answers: Answers): string {
  return questions
    .map((q) => answers[q.key].trim())
    .filter(Boolean)
    .map((answer) => (/[.!?]$/.test(answer) ? answer : `${answer}.`))
    .join(" ");
}

/**
 * "About your business" while the listing is being built: a few small boxes, not one big one
 * (or what they wrote, once there is something), and the same for Meet the owner.
 */
export default function AboutQuestions() {
  const { listing, token, backHref, finish } = useWizard();
  const [answers, setAnswers] = useState<Answers>(BLANK);
  const [written, setWritten] = useState({
    description: listing.description ?? "",
    about_owner: listing.about_owner ?? "",
  });
  // Decided once: saving fills these in just before moving on.
  const [asks] = useState(() => ({
    description: !listing.description?.trim(),
    owner: isBuilding(listing),
    ownerQuestions: !listing.about_owner?.trim(),
  }));
  const draft = useFormDraft(`about:${listing.slug}`, { ...answers, ...written }, (saved) => {
    const { description, about_owner, ...rest } = saved;
    setAnswers((a) => ({ ...a, ...rest }));
    setWritten((w) => ({ description: description ?? w.description, about_owner: about_owner ?? w.about_owner }));
  });
  const form = useFormSubmit({ fields: FIELDS });

  /** The text to save. One answer of any length is enough: our team writes the rest. */
  function read(asked: boolean, questions: readonly Question[], name: "description" | "about_owner", missing: string) {
    const text = asked ? describe(questions, answers) : written[name].trim();
    return { text, problem: text ? {} : { [asked ? questions[0].key : name]: missing } };
  }

  const submit = form.handleSubmit(async () => {
    const about = read(asks.description, QUESTIONS, "description", "Tell us a little about your business. A few words is fine.");
    const owner = asks.owner
      ? read(asks.ownerQuestions, OWNER_QUESTIONS, "about_owner", "Tell us a little about you. A few words is fine.")
      : null;
    const problems = { ...about.problem, ...owner?.problem };
    if (Object.keys(problems).length > 0) throw ApiError.validation(problems);
    await updateListing(token, listing.slug, { description: about.text, ...(owner ? { about_owner: owner.text } : {}) });
    draft.clear();
    await finish();
  });

  const boxes = (questions: readonly Question[]) =>
    questions.map((q) => (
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
    ));

  const box = (name: "description" | "about_owner", label: string) => (
    <FormField
      as="textarea"
      label={label}
      {...form.field(name)}
      rows={7}
      value={written[name]}
      onChange={(e) => setWritten((w) => ({ ...w, [name]: e.target.value }))}
    />
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {asks.description ? boxes(QUESTIONS) : box("description", "About your business")}
      {asks.owner && (
        <section aria-labelledby="meet-owner" className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
          <div className="flex flex-col gap-1">
            <h2 id="meet-owner" className="font-display font-bold text-[16px] text-[#423926]">
              Meet the owner
            </h2>
            <p className="font-body text-[13px] text-[#596155]">
              People love knowing who they&apos;re supporting. Again, a couple sentences will do, and
              we&apos;ll polish the wording.
            </p>
          </div>
          {asks.ownerQuestions ? boxes(OWNER_QUESTIONS) : box("about_owner", "Your story")}
        </section>
      )}
      <StepActions label="Continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
