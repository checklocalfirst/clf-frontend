"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import IncompleteListingsTab from "@/components/admin/IncompleteListingsTab";
import NeverSignedInTab from "@/components/admin/NeverSignedInTab";
import { useNeedsAttention } from "@/components/admin/NeedsAttentionProvider";
import ReviewsPage from "@/components/admin/reviews/ReviewsPage";
import SignupProblemsTab from "@/components/admin/SignupProblemsTab";
import Tabs, { type TabItem } from "@/components/admin/Tabs";
import { reviewsPending } from "@/lib/admin/needsAttention";
import { isReviewType } from "@/lib/admin/reviews";
import { listSignupProblems, type SignupProblem } from "@/lib/admin/signupProblems";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { normalizePhoneForDisplay } from "@/lib/normalize";
import PremiumMark from "@/components/admin/PremiumMark";
import ContactHistory from "./ContactHistory";
import { useApiResource } from "@/lib/useApiResource";
import {
  CHANNEL_LABELS,
  daysAgo,
  getListingsBoard,
  groupByStage,
  STAGES,
  type BoardListing,
  type BoardStage,
  type BoardTodo,
} from "@/lib/team/listingsBoard";

const linkClass = "text-[#2c4a34] underline hover:text-[#253022]";

/** The board's tabs. Everyone gets the board; the rest show owners' emails and send email, so admins only. */
export const BOARD_TABS = ["board", "approve", "reminders", "signup-problems"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];

export function isBoardTab(value: string | null | undefined): value is BoardTab {
  return BOARD_TABS.some((id) => id === value);
}

/**
 * The listings board: every business, grouped by where its listing is, with who acts next.
 * Admins also get the tabs that used to be Reviews (approve listings, photos and suggested
 * edits) and Needs attention (reminder emails, signup problems), so it's all in one place
 * (Tessa, 2026-12-21). The open tab is kept in `?tab=` so links and reloads land on it.
 */
export default function ListingsBoardView() {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requested = searchParams.get("tab");
  const active: BoardTab = isAdmin && isBoardTab(requested) ? requested : "board";

  function selectTab(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === "board") params.delete("tab");
    else params.set("tab", id);
    if (id !== "approve") params.delete("type");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-6 max-w-[1000px]">
      <div className="flex flex-col gap-2">
        <Link href="/admin/team" className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors w-fit">
          ← Back to Team home
        </Link>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Listings board</h2>
      </div>
      {isAdmin ? (
        <AdminTabs active={active} onChange={selectTab} />
      ) : (
        <Board isAdmin={false} />
      )}
    </div>
  );
}

function AdminTabs({ active, onChange }: { active: BoardTab; onChange: (id: string) => void }) {
  const searchParams = useSearchParams();
  // The same request as the nav badge (NeedsAttentionProvider), not a second one.
  const needs = useNeedsAttention();
  // Its own request (the API reads Stripe for it); started with the page so the tab shows a count.
  const signupProblems = useApiResource<SignupProblem[]>(listSignupProblems);
  const data = needs.data;
  const tabs: TabItem[] = [
    { id: "board", label: "Board" },
    { id: "approve", label: "Approve", count: data ? reviewsPending(data) : null },
    { id: "reminders", label: "Reminders", count: data ? data.incomplete.length + data.never_signed_in.length : null },
    { id: "signup-problems", label: "Signup problems", count: signupProblems.data?.length },
  ];
  const type = searchParams.get("type");

  function panel() {
    if (active === "board") return <Board isAdmin />;
    if (active === "approve") return <ReviewsPage initialType={isReviewType(type) ? type : "all"} />;
    if (active === "signup-problems") {
      const { data: rows, loading, error, refetch } = signupProblems;
      return <SignupProblemsTab data={rows} loading={loading} error={error} refetch={refetch} />;
    }
    if (needs.loading && !data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
    if (needs.error || !data) {
      return (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
          <span>{needs.error ?? "Couldn't load this list."}</span>
          <button type="button" onClick={needs.refetch} className="underline cursor-pointer">
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-3">
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Unfinished listings</h3>
          <p className="font-body text-[13px] text-[#596155]">
            Check the board&apos;s contact history first so nobody gets a reminder twice.
          </p>
          <IncompleteListingsTab rows={data.incomplete} onSent={needs.refetch} />
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Never signed in</h3>
          <NeverSignedInTab rows={data.never_signed_in} onSent={needs.refetch} />
        </section>
      </div>
    );
  }

  return (
    <Tabs label="Listings board" tabs={tabs} active={active} onChange={onChange}>
      {panel()}
    </Tabs>
  );
}

function Board({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error, refetch } = useApiResource(getListingsBoard);
  const groups = data ? groupByStage(data) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="font-body text-[15px] text-[#596155]">
          Every business, how to reach its owner, and what its listing is waiting on, split into what we can do ourselves (from their website
          and Instagram) and what only the owner can give us. Yellow items are needed before a listing can go live,
          including a main photo.
        </p>
        <p className="font-body text-[14px] text-[#596155]">
          Before you reach out to an owner, check when they were last contacted, then log what you did. Owners often
          answer an Instagram DM faster than an email.
        </p>
      </div>

      {loading && !data && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

      {groups && (
        <>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="How many in each stage">
            {STAGES.map(({ stage, title }) => (
              <li key={stage}>
                <a href={`#${stage}`} className="block bg-white border border-[#dbe0d9] rounded-[12px] px-4 py-3 hover:border-[#b7a78c] transition-colors">
                  <span className="block font-display font-bold text-[24px] text-[#423926]">{groups[stage].length}</span>
                  <span className="block font-body text-[13px] text-[#596155]">{title}</span>
                </a>
              </li>
            ))}
          </ul>

          {STAGES.map(({ stage, title, about }) => (
            <section key={stage} id={stage} className="flex flex-col gap-3 scroll-mt-24">
              <div>
                <h3 className="font-display font-bold text-[18px] text-[#423926]">
                  {title} <span className="text-[#b7a78c]">({groups[stage].length})</span>
                </h3>
                <p className="font-body text-[13px] text-[#596155]">{about}</p>
              </div>
              {groups[stage].length === 0 ? (
                <p className="font-body text-[14px] text-[#596155] italic">None right now.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {groups[stage].map((listing) => (
                    <BoardRow key={listing.business_id} listing={listing} stage={stage} isAdmin={isAdmin} onChanged={refetch} />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

function BoardRow({
  listing,
  stage,
  isAdmin,
  onChanged,
}: {
  listing: BoardListing;
  stage: BoardStage;
  isAdmin: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const last = listing.last_contact;
  const count = listing.contact_count ?? 0;
  return (
    <li className="bg-white border border-[#dbe0d9] rounded-[12px] px-4 py-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-display font-bold text-[15px] text-[#423926]">{listing.name}<PremiumMark id={listing.business_id} /></span>
        <span className="flex flex-wrap gap-x-4 font-body text-[13px]">
          <span className="text-[#596155]">{listing.percent}% filled in</span>
          {stage === "live" && (
            <Link href={`/businesses/${listing.slug}`} className={linkClass}>
              See listing
            </Link>
          )}
          {isAdmin && stage === "ready" && listing.submitted && (
            <Link href="?tab=approve&type=listings" aria-label={`Approve ${listing.name}`} className={`${linkClass} font-semibold`}>
              Approve
            </Link>
          )}
          {isAdmin && (
            <Link href={`/admin/businesses/${listing.business_id}`} className={linkClass}>
              {stage === "ready" && !listing.submitted ? "Put live in admin" : "Open in admin"}
            </Link>
          )}
        </span>
      </div>
      <ReachOwner contact={listing.contact} />
      {listing.we_can_do.length > 0 && <Chips label="We can do it" items={listing.we_can_do} />}
      {listing.need_from_owner.length > 0 && <Chips label="Need from the owner" items={listing.need_from_owner} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-[13px]">
        <span className="text-[#596155]">
          {last ? (
            <>
              Last contact:{" "}
              <span className="text-[#423926]">
                {last.source === "website" ? "Website email" : CHANNEL_LABELS[last.channel]}, {formatDate(last.at)} ({daysAgo(last.at)})
              </span>
            </>
          ) : (
            "No contact logged yet"
          )}
        </span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="text-[#2c4a34] underline hover:text-[#253022] cursor-pointer"
        >
          {open ? "Hide contact history" : `Contact history${count > 0 ? ` (${count})` : ""}`}
        </button>
        {listing.instagram_url?.startsWith("https://") && (
          <a href={listing.instagram_url} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Open their Instagram
          </a>
        )}
      </div>
      {open && <ContactHistory businessId={listing.business_id} businessName={listing.name} onChanged={onChanged} />}
    </li>
  );
}

/** Who the owner is and how to reach them, from the listing's own phone and email. */
function ReachOwner({ contact }: { contact: BoardListing["contact"] }) {
  if (!contact || (!contact.owner_first_name && !contact.phone && !contact.email)) return null;
  const formatted = contact.phone ? normalizePhoneForDisplay(contact.phone) : null;
  const phone = formatted?.ok ? formatted.value : contact.phone;
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 font-body text-[13px] text-[#596155]">
      {contact.owner_first_name && (
        <span>
          Owner: <span className="text-[#423926]">{contact.owner_first_name}</span>
        </span>
      )}
      {contact.phone && (
        <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
          {phone}
        </a>
      )}
      {contact.email && (
        <a href={`mailto:${contact.email}`} className={linkClass}>
          {contact.email}
        </a>
      )}
    </p>
  );
}

/** Yellow chips are needed before the listing can go live; gray ones are extras. */
function Chips({ label, items }: { label: string; items: BoardTodo[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 font-body text-[13px]">
      <span className="text-[#596155]">{label}:</span>
      {items.map((item) => (
        <span
          key={item.label}
          title={item.required ? "Needed before it can go live" : "Nice to have"}
          className={item.required ? "rounded-full px-3 py-[2px] bg-[#f9dca4] text-[#423926]" : "rounded-full px-3 py-[2px] bg-[#f1ede4] text-[#596155]"}
        >
          {item.label}
          {item.required && <span className="sr-only"> (needed to go live)</span>}
        </span>
      ))}
    </div>
  );
}
