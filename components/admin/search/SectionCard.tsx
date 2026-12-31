"use client";

import { useState } from "react";
import Link from "next/link";
import TimeAgo from "@/components/admin/TimeAgo";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { usePress, type Act } from "@/components/team/home/act";
import { linkClass, primaryButton, secondaryButton } from "@/components/team/social/shared";
import { addLead, isFinished, nextStep, removeLead, setLeadStatus, timesText, todoFor, type GapSection, type Lead } from "@/lib/admin/searchGaps";
import { addTodo } from "@/lib/team/messageBoard";
import { useFormSubmit } from "@/lib/useFormSubmit";
import WordRows, { type Section } from "./WordRows";

export interface Teammate {
  user_id: string;
  name: string;
}

const smallButton = `${linkClass} cursor-pointer font-body text-[14px] disabled:opacity-60`;
const summaryClass = "cursor-pointer font-body text-[14px] text-[#2c4a34]";

const KIND_LABELS: Record<Lead["kind"], string> = {
  invite: "Invite",
  finish_signup: "Signed up, not live yet",
  ask: "Already with us",
};

/** One section of the directory shoppers came up empty in: what they wanted, and who to contact. */
export default function SectionCard({ section, sections, team, act }: { section: GapSection; sections: readonly Section[]; team: readonly Teammate[]; act: Act }) {
  const { category, empty_visits, live, live_count, words, leads } = section;
  const headingId = `gap-${category.id}`;
  const open = leads.filter((lead) => !isFinished(lead));
  const finished = leads.filter(isFinished);
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-white p-5">
      <div className="flex flex-col gap-1">
        <h3 id={headingId} className="font-display text-[18px] font-bold text-[#423926]">
          {category.name}
        </h3>
        <p className="font-body text-[16px] font-semibold text-[#2c4a34]">{nextStep(section)}</p>
      </div>

      <div className="flex flex-col gap-2 font-body text-[14px] text-[#423926]">
        {empty_visits && (
          <p>
            Shoppers opened this section {timesText(empty_visits.times)} and found nothing in it.{" "}
            {live_count > 0 ? `${live.map(({ name }) => name).join(", ")} is the only listing there now.` : "It's still empty."}
          </p>
        )}
        {words.length > 0 && (
          <p>
            {empty_visits ? "They also searched for " : "Shoppers searched for "}
            {words.map(({ query, times }, index) => (
              <span key={query} className="[overflow-wrap:anywhere]">
                {index > 0 && ", "}
                <strong className="font-semibold">{query}</strong>
                {times > 1 && ` (${timesText(times)})`}
              </span>
            ))}
            .
          </p>
        )}
      </div>

      {leads.length > 0 && (
        <ul className="flex flex-col divide-y divide-[#dbe0d9] border-y border-[#dbe0d9]">
          {[...open, ...finished].map((lead) => (
            <LeadRow key={lead.id} lead={lead} section={category.name} team={team} act={act} />
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3">
        <details>
          <summary className={summaryClass}>Add a business to contact</summary>
          <AddLead categoryId={category.id} act={act} />
        </details>
        {words.length > 0 && (
          <details>
            <summary className={summaryClass}>Move or fix these words</summary>
            <WordRows words={words} sections={sections} categoryId={category.id} act={act} />
          </details>
        )}
      </div>
    </section>
  );
}

export function LeadRow({ lead, section, team, act }: { lead: Lead; section: string; team: readonly Teammate[]; act: Act }) {
  const { busy, press } = usePress(act);
  const finished = isFinished(lead);
  const setStatus = (status: Lead["status"], done: string) => press((t) => setLeadStatus(t, lead.id, status), done);
  return (
    <li className="flex flex-col gap-3 py-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-3 font-body text-[15px]">
          <span className={`font-semibold ${finished ? "text-[#596155]" : "text-[#253022]"}`}>
            {lead.link ? (
              <a href={lead.link} target="_blank" rel="noopener noreferrer" className="underline">
                {lead.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              lead.name
            )}
          </span>
          <span className="text-[13px] text-[#596155]">{KIND_LABELS[lead.kind]}</span>
        </p>
        {lead.reason && <p className="max-w-[640px] font-body text-[14px] text-[#423926]">{lead.reason}</p>}
        <LeadProgress lead={lead} />
      </div>
      <div className="flex flex-shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        {lead.status === "todo" && !finished && (
          <button type="button" disabled={busy} aria-label={`I contacted ${lead.name}`} onClick={() => setStatus("contacted", "Marked as contacted.")} className={secondaryButton}>
            I contacted them
          </button>
        )}
        {lead.status !== "done" && !finished && lead.kind === "ask" && (
          <button type="button" disabled={busy} aria-label={`Done with ${lead.name}`} onClick={() => setStatus("done", "Done.")} className={smallButton}>
            Done
          </button>
        )}
        {lead.status !== "todo" && (
          <button type="button" disabled={busy} aria-label={`Put ${lead.name} back to do`} onClick={() => setStatus("todo", "Put back.")} className={smallButton}>
            Undo
          </button>
        )}
        {!finished && team.length > 0 && (
          <select
            aria-label={`Give ${lead.name} to someone on the team`}
            value=""
            disabled={busy}
            onChange={(e) => {
              const person = team.find(({ user_id }) => user_id === e.target.value);
              if (person) press((t) => addTodo(t, { title: todoFor(lead, section), assigned_to: person.user_id }), `Added to ${person.name}'s to-do list.`);
            }}
            className="h-[44px] rounded-[8px] border border-[#dbe0d9] bg-white px-3 font-body text-[14px] text-[#423926]"
          >
            <option value="">Give to…</option>
            {team.map(({ user_id, name }) => (
              <option key={user_id} value={user_id}>
                {name}
              </option>
            ))}
          </select>
        )}
        <button type="button" disabled={busy} aria-label={`Take ${lead.name} off the list`} onClick={() => press((t) => removeLead(t, lead.id), "Taken off the list.")} className={smallButton}>
          Remove
        </button>
      </div>
    </li>
  );
}

function LeadProgress({ lead }: { lead: Lead }) {
  const textClass = "font-body text-[14px] text-[#596155]";
  if (lead.kind === "ask") {
    if (lead.status === "done" || !lead.business_id) return lead.status === "done" ? <p className={textClass}>Done</p> : null;
    return (
      <p className={textClass}>
        {lead.contacted_at && <>Contacted <TimeAgo iso={lead.contacted_at} />. </>}
        If they do,{" "}
        <Link href={`/admin/businesses/${lead.business_id}/services`} className={linkClass}>
          add it to their keywords
        </Link>
        .
      </p>
    );
  }
  if (lead.joined === "live") return <p className="font-body text-[14px] font-semibold text-[#2c4a34]">✓ On the website now</p>;
  return (
    <>
      {lead.joined === "signed_up" && lead.kind === "invite" && <p className="font-body text-[14px] font-semibold text-[#2c4a34]">They&apos;ve signed up! Not live yet.</p>}
      {lead.contacted_at && <p className={textClass}>Contacted <TimeAgo iso={lead.contacted_at} /></p>}
      {lead.joined === "signed_up" && lead.business_id && (
        <p className={textClass}>
          <Link href={`/admin/team/listings?open=${lead.business_id}`} className={linkClass}>
            Open on the listings board
          </Link>
        </p>
      )}
    </>
  );
}

function AddLead({ categoryId, act }: { categoryId: number; act: Act }) {
  const form = useFormSubmit({ idPrefix: `lead-${categoryId}-`, fields: { name: "Business name", reason: "Why them", link: "Website or Instagram link" } });
  const [values, setValues] = useState({ name: "", reason: "", link: "" });
  const field = (name: keyof typeof values) => ({
    ...form.field(name),
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((all) => ({ ...all, [name]: e.target.value })),
  });
  return (
    <form
      onSubmit={form.handleSubmit(async () => {
        await act((t) => addLead(t, { category_id: categoryId, ...values }), "Added to the list.");
        setValues({ name: "", reason: "", link: "" });
      })}
      className="mt-3 flex flex-col gap-3 rounded-[10px] bg-[#faf8f5] p-4"
    >
      <ErrorSummary {...form.summary} />
      <div className="flex flex-col gap-3 lg:flex-row">
        <FormField label="Business name" {...field("name")} maxLength={120} className="flex-1" />
        <FormField label="Website or Instagram link (optional)" {...field("link")} className="flex-1" />
      </div>
      <FormField label="Why them, or what to ask (optional)" {...field("reason")} maxLength={300} />
      <button type="submit" disabled={form.submitting} className={`${primaryButton} self-start`}>
        {form.submitting ? "Adding…" : "Add"}
      </button>
    </form>
  );
}
