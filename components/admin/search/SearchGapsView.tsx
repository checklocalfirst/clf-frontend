"use client";

import { useCallback, type ReactNode } from "react";
import { useToast } from "@/components/dashboard/ToastProvider";
import { usePress, type Act } from "@/components/team/home/act";
import { linkClass } from "@/components/team/social/shared";
import { getSearchGaps, sortWord, timesText, type CoveredWord, type SearchGaps } from "@/lib/admin/searchGaps";
import { useToken } from "@/lib/auth";
import { getCategories } from "@/lib/directory";
import { getTodoLists } from "@/lib/team/messageBoard";
import { useApiResource } from "@/lib/useApiResource";
import SectionCard, { LeadRow } from "./SectionCard";
import WordRows, { type Section } from "./WordRows";

/** Missed searches as a list of who to reach out to, the most wanted section first. */
export default function SearchGapsView({ days }: { days: number }) {
  const token = useToken();
  const toast = useToast();
  const { data, error, refetch } = useApiResource((t) => getSearchGaps(t, days), [days]);
  const { data: categories } = useApiResource(getCategories);
  const { data: todos } = useApiResource(getTodoLists);

  const act: Act = useCallback(
    async (action, done) => {
      if (!token) return;
      await action(token);
      if (done) toast.success(done);
      refetch();
    },
    [token, toast, refetch]
  );

  if (error && !data) return <p className="font-body text-[14px] text-red-700">{error}</p>;
  if (!data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;

  const sections: Section[] = [...(categories ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const team = todos?.others ?? [];
  const coveredCount = data.covered.words.length + data.covered.sections.length;
  return (
    <div className="flex flex-col gap-6">
      {error && <p className="font-body text-[14px] text-red-700">{error}</p>}
      {data.to_do.length === 0 && data.unsorted.length === 0 && (
        <p className="rounded-[16px] border border-[#dbe0d9] bg-white p-6 font-body text-[15px] text-[#423926]">Nothing to chase. Everything shoppers looked for is on the site.</p>
      )}
      {data.to_do.map((section) => (
        <SectionCard key={section.category.id} section={section} sections={sections} team={team} act={act} />
      ))}

      {data.leads_without_section.length > 0 && (
        <Group title="Their section was deleted">
          <ul className="flex flex-col divide-y divide-[#dbe0d9]">
            {data.leads_without_section.map((lead) => (
              <LeadRow key={lead.id} lead={lead} section="no section" team={team} act={act} />
            ))}
          </ul>
        </Group>
      )}

      {data.unsorted.length > 0 && (
        <Group title="New words to sort" about="Say which section each belongs in, once. Ignore typos and tests.">
          <WordRows words={data.unsorted} sections={sections} act={act} />
          {data.words_left_out > 0 && <p className="font-body text-[14px] text-[#596155]">{data.words_left_out} more will show as you sort these.</p>}
        </Group>
      )}

      {coveredCount > 0 && <Covered covered={data.covered} act={act} />}
      {data.ignored.length > 0 && <Ignored words={data.ignored} act={act} />}
    </div>
  );
}

function Group({ title, about, children }: { title: string; about?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2 rounded-[16px] border border-[#dbe0d9] bg-white p-5">
      <h3 className="font-display text-[18px] font-bold text-[#423926]">{title}</h3>
      {about && <p className="font-body text-[14px] text-[#596155]">{about}</p>}
      {children}
    </section>
  );
}

/** Covered words shown before the rest are folded away. */
const COVERED_SHOWN = 6;

function Covered({ covered, act }: { covered: SearchGaps["covered"]; act: Act }) {
  return (
    <Group title="Taken care of" about="Shoppers missed these before. A listing has them now, so there's nothing to do.">
      <ul className="flex flex-col divide-y divide-[#dbe0d9]">
        {covered.sections.map(({ category, live, live_count }) => (
          <li key={category.id} className="py-3 font-body text-[15px] text-[#423926]">
            <span aria-hidden="true">✓ </span>
            <strong className="font-semibold">{category.name}</strong> was empty. Now it has {live.map(({ name }) => name).join(", ")}
            {live_count > live.length && ` and ${live_count - live.length} more`}.
          </li>
        ))}
        {covered.words.slice(0, COVERED_SHOWN).map((word) => (
          <CoveredRow key={word.query} word={word} act={act} />
        ))}
      </ul>
      {covered.words.length > COVERED_SHOWN && (
        <details className="border-t border-[#dbe0d9] pt-3 font-body text-[14px]">
          <summary className="cursor-pointer text-[#2c4a34]">{covered.words.length - COVERED_SHOWN} more</summary>
          <ul className="flex flex-col divide-y divide-[#dbe0d9]">
            {covered.words.slice(COVERED_SHOWN).map((word) => (
              <CoveredRow key={word.query} word={word} act={act} />
            ))}
          </ul>
        </details>
      )}
    </Group>
  );
}

function CoveredRow({ word: { query, business_ids, businesses }, act }: { word: CoveredWord; act: Act }) {
  const { busy, press } = usePress(act);
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 font-body text-[15px] text-[#423926]">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span aria-hidden="true">✓ </span>
        <strong className="font-semibold">{query}</strong> now finds {businesses.map(({ name }) => name).join(", ")}
      </span>
      <button
        type="button"
        disabled={busy}
        aria-label={`That's not what “${query}” meant`}
        onClick={() => press((t) => sortWord(t, { query, not_business_ids: business_ids }), "Back on the list as missing.")}
        className={`${linkClass} cursor-pointer text-[14px]`}
      >
        Not what they meant
      </button>
    </li>
  );
}

function Ignored({ words, act }: { words: SearchGaps["ignored"]; act: Act }) {
  const { busy, press } = usePress(act);
  return (
    <details className="font-body text-[14px] text-[#423926]">
      <summary className="cursor-pointer text-[#2c4a34]">Ignored words ({words.length})</summary>
      <ul className="mt-2 flex flex-col gap-2">
        {words.map(({ query, times }) => (
          <li key={query} className="[overflow-wrap:anywhere]">
            {query} <span className="text-[#596155]">{timesText(times)}</span>{" "}
            <button type="button" disabled={busy} aria-label={`Put “${query}” back`} onClick={() => press((t) => sortWord(t, { query, ignored: false }), "Put back.")} className={`${linkClass} ml-2 cursor-pointer`}>
              Put back
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
