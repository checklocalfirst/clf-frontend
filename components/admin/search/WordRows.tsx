"use client";

import Link from "next/link";
import { usePress, type Act } from "@/components/team/home/act";
import { linkClass } from "@/components/team/social/shared";
import { sortWord, timesText, type MissedWord } from "@/lib/admin/searchGaps";

export interface Section {
  id: number;
  name: string;
}

/** Words shoppers typed, each with the ways to deal with it: a section, a synonym, or nothing. */
export default function WordRows({ words, sections, categoryId, act }: { words: readonly MissedWord[]; sections: readonly Section[]; categoryId?: number; act: Act }) {
  return (
    <ul className="mt-2 flex flex-col divide-y divide-[#dbe0d9]">
      {words.map((word) => (
        <WordRow key={word.query} word={word} sections={sections} categoryId={categoryId} act={act} />
      ))}
    </ul>
  );
}

function WordRow({ word: { query, times }, sections, categoryId, act }: { word: MissedWord; sections: readonly Section[]; categoryId?: number; act: Act }) {
  const { busy, press } = usePress(act);
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      <p className="min-w-0 font-body text-[15px] text-[#423926] [overflow-wrap:anywhere] sm:w-[220px]">
        <strong className="font-semibold">{query}</strong> <span className="text-[14px] text-[#596155]">{timesText(times)}</span>
      </p>
      <select
        aria-label={`Section for “${query}”`}
        value={categoryId ?? ""}
        disabled={busy}
        onChange={(e) => press((t) => sortWord(t, { query, category_id: Number(e.target.value) }), "Moved.")}
        className="h-[44px] max-w-full rounded-[8px] border border-[#dbe0d9] bg-white px-3 font-body text-[14px] text-[#423926]"
      >
        {!categoryId && <option value="">Choose a section…</option>}
        {sections.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <Link href={`/admin/search-synonyms?term=${encodeURIComponent(query)}`} aria-label={`Add a synonym for “${query}”`} className={`${linkClass} font-body text-[14px]`}>
        Add a synonym
      </Link>
      <button type="button" disabled={busy} aria-label={`Ignore “${query}”`} onClick={() => press((t) => sortWord(t, { query, ignored: true }), "Ignored.")} className={`${linkClass} cursor-pointer font-body text-[14px]`}>
        Ignore
      </button>
    </li>
  );
}
