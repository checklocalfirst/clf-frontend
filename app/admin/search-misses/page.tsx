"use client";

import { useState } from "react";
import { useApiResource } from "@/lib/useApiResource";
import { getRecentSearchMisses, type SearchMiss } from "@/lib/admin/searchMisses";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import Pager from "@/components/dashboard/Pager";
import SearchGapsView from "@/components/admin/search/SearchGapsView";
import SearchWordsHeader from "@/components/admin/SearchWordsHeader";
import SearchMissLabel from "@/components/admin/SearchMissLabel";

const PERIODS = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year" },
] as const;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

const RECENT_COLUMNS: Column<SearchMiss>[] = [
  {
    key: "query",
    header: "Search",
    render: (m) => <SearchMissLabel query={m.query} category_slug={m.category_slug} had_location={m.had_location} />,
  },
  {
    key: "filters",
    header: "Filters",
    render: (m) =>
      [m.query && m.category_slug && m.category_slug, m.query && m.had_location && "near me"].filter(Boolean).join(", ") || "—",
  },
  { key: "did_you_mean", header: "Suggested", render: (m) => m.did_you_mean ?? "—" },
  { key: "created_at", header: "When", render: (m) => formatDate(m.created_at) },
];

export default function AdminSearchMissesPage() {
  const [days, setDays] = useState<number>(90);
  const [showAll, setShowAll] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <SearchWordsHeader />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="font-body text-[15px] text-[#423926] max-w-[640px]">
          What shoppers looked for and didn&apos;t find, and who to reach out to about it. The most wanted is first.
          Visits can include search engines reading the site, so go by the order more than the exact number.
        </p>
        <div className="flex gap-2" role="group" aria-label="Time range">
          {PERIODS.map((period) => (
            <button
              key={period.days}
              type="button"
              onClick={() => setDays(period.days)}
              aria-pressed={days === period.days}
              className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] transition-colors cursor-pointer ${
                days === period.days
                  ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                  : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      <SearchGapsView days={days} />

      <details onToggle={(e) => setShowAll(e.currentTarget.open)}>
        <summary className="cursor-pointer font-body text-[14px] text-[#2c4a34]">See every missed search, one by one</summary>
        {showAll && <EveryMiss />}
      </details>
    </div>
  );
}

function EveryMiss() {
  const [page, setPage] = useState(1);
  const recent = useApiResource((t) => getRecentSearchMisses(t, { page, limit: 20 }), [page]);
  return (
    <div className="mt-4 flex flex-col gap-4">
      {recent.loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {recent.error && <p className="font-body text-[14px] text-red-600">{recent.error}</p>}
      {recent.data && (
        <>
          <DataTable columns={RECENT_COLUMNS} rows={recent.data.data} rowKey={(m) => m.id} emptyMessage="No missed searches yet." />
          <Pager page={page} totalPages={recent.data.pagination.totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
