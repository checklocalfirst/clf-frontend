"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useApiResource } from "@/lib/useApiResource";
import {
  BUSINESS_STATUSES,
  listAdminBusinesses,
  STATUS_LABELS,
  type AdminBusinessSort,
} from "@/lib/admin/businesses";
import type { Business, BusinessStatus } from "@/lib/directory";
import { placeLine } from "@/lib/listing/address";
import Banner from "@/components/admin/look/Banner";
import { BusinessCard, Label } from "@/components/admin/look/cards";
import { useBusinessPhotos } from "@/components/admin/look/photos";
import type { Tone } from "@/components/admin/look/styles";
import DataTable, { type Column } from "@/components/dashboard/DataTable";
import Pager from "@/components/dashboard/Pager";
import PremiumCheckinPanel from "@/components/admin/PremiumCheckinPanel";
import PremiumMark from "@/components/admin/PremiumMark";

const STATUS_BADGE: Record<BusinessStatus, string> = {
  pending: "bg-[#faf6e9] text-[#8a6d1f] border-[#e0c56b]",
  approved: "bg-[#f0f5ee] text-[#2c4a34] border-[#9ca889]",
  suspended: "bg-red-50 text-red-700 border-red-200",
  rejected: "bg-[#f4f3ee] text-[#596155] border-[#dbe0d9]",
};

const STATUS_TONE: Record<BusinessStatus, Tone> = { pending: "gold", approved: "green", suspended: "rust", rejected: "plain" };

/** Lists across every business. They used to be in the menu. */
const NOW_AND_THEN = [
  ["All keywords", "/admin/services"],
  ["All discounts", "/admin/discounts"],
  ["Categories", "/admin/categories"],
  ["Activity history", "/admin/activity"],
] as const;
/** How long typing pauses before the list searches, so each letter isn't its own search. */
const SEARCH_DELAY_MS = 300;

function isStatus(value: string | null): value is BusinessStatus {
  return (BUSINESS_STATUSES as readonly string[]).includes(value ?? "");
}

// useSearchParams needs a Suspense boundary in a prerendered page.
export default function AdminBusinessesPage() {
  return (
    <Suspense fallback={<p className="font-body text-[14px] text-[#596155]">Loading businesses…</p>}>
      <AdminBusinessesList />
    </Suspense>
  );
}

function AdminBusinessesList() {
  // The search, order, filter and page live in the address, so going back from a
  // business returns to the same list instead of starting over.
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const sort: AdminBusinessSort = params.get("sort") === "name" ? "name" : "newest";
  const rawStatus = params.get("status");
  const statusFilter: BusinessStatus | "all" = isStatus(rawStatus) ? rawStatus : "all";
  const asList = params.get("view") === "list";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  // The API filters by status and name, so every page and the page count match what's shown.
  const status = statusFilter === "all" ? undefined : statusFilter;
  const { data, loading, error } = useApiResource(
    (t) => listAdminBusinesses(t, { page, limit: 20, status, q, sort }),
    [page, status, q, sort]
  );

  const photos = useBusinessPhotos();

  /** Changes part of the list's address. A new search, order or filter goes back to page 1. */
  function update(changes: Partial<Record<"q" | "sort" | "status" | "page" | "view", string | null>>) {
    if ("q" in changes) setPushedQ(changes.q ?? "");
    const next = new URLSearchParams(params.toString());
    if (!("page" in changes) && !("view" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  // What's typed in the box. It searches once typing pauses.
  const [typed, setTyped] = useState(q);
  // The last search this page put in the address. When the address's search changes some
  // other way (Back or Forward), the box shows that search instead. A search this page made
  // leaves the box alone, so letters typed while it loads aren't lost.
  const [pushedQ, setPushedQ] = useState(q);
  const [shownQ, setShownQ] = useState(q);
  if (shownQ !== q) {
    setShownQ(q);
    if (q !== pushedQ) {
      setPushedQ(q);
      setTyped(q);
    }
  }
  useEffect(() => {
    if (typed.trim() === q) return;
    const timer = setTimeout(() => update({ q: typed.trim() || null }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- update reads the latest address; re-running on it would restart the wait on every render
  }, [typed, q]);

  function chooseFilter(next: BusinessStatus | "all") {
    update({ status: next === "all" ? null : next });
  }

  function emptyMessage(): string {
    const kind = status ? `${STATUS_LABELS[status].toLowerCase()} ` : "";
    if (q) return `No ${kind}businesses have “${q}” in their name. Check the spelling, or try fewer letters.`;
    return status ? `No ${kind}businesses.` : "No businesses yet.";
  }

  const columns: Column<Business>[] = [
    {
      key: "name",
      header: "Name",
      render: (b) => (
        <>
          <Link
            href={`/admin/businesses/${b.id}`}
            className="font-display font-bold text-[13px] text-[#253022] hover:underline"
          >
            {b.name}
          </Link>
          <PremiumMark id={b.id} />
        </>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (b) => (
        <span
          className={`inline-block px-2 py-1 rounded-full border text-[11px] font-display font-bold uppercase ${STATUS_BADGE[b.status]}`}
        >
          {STATUS_LABELS[b.status] ?? b.status}
        </span>
      ),
    },
    { key: "tier", header: "Tier", render: (b) => (b.business_tier === "premium" ? "Premium" : "Basic") },
    { key: "city", header: "City", render: (b) => placeLine(b) ?? "—" },
    { key: "created", header: "Created", render: (b) => new Date(b.created_at).toLocaleDateString() },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Banner compact title="Businesses" script="Every one of them has a story." photos={["/home/market-street.jpg"]} photoPosition="50% 62%">
        <label className="flex max-w-[640px] flex-col gap-2">
          <span className="font-body font-semibold text-[15px]">Find a business</span>
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              // Enter searches right away instead of waiting for the pause.
              if (e.key === "Enter") update({ q: typed.trim() || null });
            }}
            placeholder="Type part of the name"
            className="h-[56px] rounded-full border-0 bg-white px-6 font-body text-[16px] text-[#151814] placeholder:text-[#596155] focus:outline-3 focus:outline-[#f3d9a4]"
          />
        </label>
      </Banner>
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter by status">
          <button
            type="button"
            onClick={() => chooseFilter("all")}
            aria-pressed={statusFilter === "all"}
            className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] uppercase transition-colors cursor-pointer ${
              statusFilter === "all"
                ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
            }`}
          >
            All
          </button>
          {BUSINESS_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => chooseFilter(s)}
              aria-pressed={statusFilter === s}
              className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] uppercase transition-colors cursor-pointer ${
                statusFilter === s
                  ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                  : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="font-display font-bold text-[12px] uppercase text-[#423926]">Order</span>
          <select
            value={sort}
            onChange={(e) => update({ sort: e.target.value === "name" ? "name" : null })}
            className="h-[42px] px-3 rounded-[10px] border border-[#dbe0d9] bg-white font-body text-[15px] text-[#151814] cursor-pointer focus:outline-2 focus:outline-[#2c4a34]"
          >
            <option value="newest">Newest first</option>
            <option value="name">A to Z</option>
          </select>
        </label>
          <button type="button" onClick={() => update({ view: asList ? null : "list" })} className="h-[42px] cursor-pointer font-body font-semibold text-[15px] text-[#2c4a34] underline hover:text-[#253022]">
            {asList ? "See photos" : "See as a list"}
          </button>
        </div>
      </div>
      {q && data && (
        <p className="font-body text-[14px] text-[#596155]" aria-live="polite">
          {data.pagination.total === 1 ? "1 match" : `${data.pagination.total} matches`}
        </p>
      )}

      {loading && <p className="font-body text-[14px] text-[#596155]">Loading businesses…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

      {data && (
        <>
          {asList || data.data.length === 0 ? (
            <DataTable columns={columns} rows={data.data} rowKey={(b) => b.id} emptyMessage={emptyMessage()} />
          ) : (
            <ul aria-label="Businesses" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1700px]:grid-cols-5">
              {data.data.map((b) => (
                <li key={b.id} className="group relative">
                  <BusinessCard id={b.id} name={b.name} url={photos.byId.get(b.id)}>
                    {/* The link covers the whole card, so the photo works too. */}
                    <Link href={`/admin/businesses/${b.id}`} className="font-body font-bold text-[17px] leading-[1.25] text-[#253022] after:absolute after:inset-0 after:rounded-[22px] group-hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-[#2c4a34]">
                      {b.name}
                    </Link>
                    <div className="mt-auto flex flex-wrap items-center gap-1 pt-1">
                      <Label tone={STATUS_TONE[b.status]}>{b.status === "approved" ? "Live" : (STATUS_LABELS[b.status] ?? b.status)}</Label>
                      <PremiumMark id={b.id} />
                    </div>
                  </BusinessCard>
                </li>
              ))}
            </ul>
          )}
          <Pager
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            onPageChange={(next) => update({ page: next > 1 ? String(next) : null })}
          />
        </>
      )}

      <PremiumCheckinPanel />

      <div className="flex flex-col gap-2 font-body text-[14px] text-[#596155]">
        <h3 className="font-display font-bold text-[18px] text-[#423926]">Now and then</h3>
        <p>You won&apos;t need these often. A business&apos;s own keywords, discounts and changes are on its page.</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {NOW_AND_THEN.map(([label, href]) => (
            <li key={href}>
              <Link href={href} className="text-[#2c4a34] underline hover:text-[#253022]">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
