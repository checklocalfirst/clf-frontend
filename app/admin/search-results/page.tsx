"use client";

import Link from "next/link";
import { useState } from "react";
import PeriodButtons from "@/components/admin/search/PeriodButtons";
import SearchWordsHeader, { SEARCH_WORDS } from "@/components/admin/SearchWordsHeader";
import StatCard from "@/components/dashboard/StatCard";
import { LoadError, sectionTitle } from "@/components/team/social/shared";
import { getSearchResults, verdict, type SearchedWord } from "@/lib/admin/searchResults";
import { searchHref } from "@/lib/search/paging";
import { useApiResource } from "@/lib/useApiResource";

const SHOWN = 10;
const text = "font-body text-[16px] leading-[1.5] text-[#423926]";
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** What typed searches led to, sorted by what to do about it. Counts from the day it went live. */
export default function AdminSearchResultsPage() {
  const [days, setDays] = useState<number>(30);
  const { data, loading, error, refetch } = useApiResource((t) => getSearchResults(t, days), [days]);
  const words = (kind: ReturnType<typeof verdict>) => data?.words.filter((word) => verdict(word) === kind) ?? [];
  const { totals } = data ?? {};

  return (
    <div className="flex flex-col gap-8">
      <SearchWordsHeader />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className={`${text} max-w-[640px]`}>
          What shoppers typed, and whether it led them to a business. Searches by you and the team aren&apos;t counted.
          {data?.since && ` Counting started ${new Date(data.since).toLocaleDateString(undefined, { dateStyle: "long" })}.`}
        </p>
        <PeriodButtons days={days} onChange={setDays} />
      </div>
      {error && <LoadError message={error} retry={refetch} />}
      {loading && !data && <p className={text}>Loading…</p>}
      {totals && totals.searches === 0 && (
        <p className={`${text} rounded-[16px] border border-[#dbe0d9] bg-white px-6 py-5`}>No searches counted in this time yet.</p>
      )}
      {totals && totals.searches > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Went to a business" value={totals.acted} hint="Website, directions, call, email, social or discount" />
            <StatCard label="Only read a listing" value={totals.opened} hint="Opened one and clicked nothing there" />
            <StatCard label="Clicked nothing" value={totals.ignored} hint="Saw results and didn't open any" />
            <StatCard label="Found nothing" value={totals.empty} hint="No business came up" />
          </div>
          <Words title="Saw results, clicked nothing" about="Look at what came up. If it's the wrong businesses, the search words or synonyms need fixing." words={words("ignored")} />
          <Words title="Opened a listing, then stopped" about="Some got what they needed by reading the address or hours. If it keeps happening, check that the listing mentions what they typed." words={words("opened")} />
          <Words title="Found nothing" about="Usually a kind of business that hasn't joined yet." words={words("empty")} link={{ href: SEARCH_WORDS, label: "See who to invite" }} />
          <Words title="These work" about="At least half of these searches led to a business." words={words("worked")} />
        </>
      )}
    </div>
  );
}

/** Searches that ended the same way, most typed first. Nothing when there are none. */
function Words({ title, about, words, link }: { title: string; about: string; words: SearchedWord[]; link?: { href: string; label: string } }) {
  const [all, setAll] = useState(false);
  if (words.length === 0) return null;
  const shown = all ? words : words.slice(0, SHOWN);
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h3 className={sectionTitle}>{title}</h3>
        <p className={text}>
          {about}{" "}
          {link && (
            <Link href={link.href} className="text-[#2c4a34] underline hover:text-[#253022]">
              {link.label}
            </Link>
          )}
        </p>
      </div>
      <ul className="overflow-hidden rounded-[16px] border border-[#dbe0d9] bg-white">
        {shown.map((word) => (
          <li
            key={word.query}
            className="flex flex-col gap-2 border-b border-[#ecece6] px-4 py-4 last:border-b-0 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_170px] md:items-center md:gap-6 md:px-6"
          >
            <span className="font-display font-bold text-[17px] text-[#253022] [overflow-wrap:anywhere]">{word.query}</span>
            <span className={text}>
              {[`Searched ${count(word.searches, "time")}`, `${count(word.results, "business", "businesses")} came up`].join(", ")}
              {word.businesses.length > 0 && <span className="block">Opened: {word.businesses.map(({ name }) => name.trim()).join(", ")}</span>}
            </span>
            {word.results > 0 && (
              <Link href={searchHref({ q: word.query })} aria-label={`See what comes up for ${word.query}`} className="font-body text-[16px] text-[#2c4a34] underline hover:text-[#253022]">
                See what comes up
              </Link>
            )}
          </li>
        ))}
      </ul>
      {words.length > SHOWN && !all && (
        <button type="button" onClick={() => setAll(true)} className="w-fit cursor-pointer font-body text-[16px] text-[#2c4a34] underline hover:text-[#253022]">
          Show {words.length - SHOWN} more
        </button>
      )}
    </section>
  );
}
