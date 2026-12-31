"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PremiumMark from "@/components/admin/PremiumMark";
import { formatDate } from "@/lib/dates";
import { normalizePhoneForDisplay } from "@/lib/normalize";
import { useApiResource } from "@/lib/useApiResource";
import {
  CHANNEL_LABELS,
  daysAgo,
  firstStage,
  getListingsBoard,
  groupByStage,
  STAGES,
  type BoardListing,
  type BoardStage,
  type BoardTodo,
} from "@/lib/team/listingsBoard";
import ContactHistory from "./ContactHistory";
import { linkClass, secondaryButton } from "./social/shared";

/** Business, what it needs, last contact, buttons. One column on a phone. */
const COLUMNS = "md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(0,1fr)_200px] md:items-center md:gap-6";
const WE_CAN = "We can do it";
const OWNER = "Need from the owner";

/**
 * One short row per business, one stage at a time (Tessa, 2026-12-30). "Open" shows how to
 * reach the owner, the extras and the contact history. The stage is kept in `?stage=`, so
 * coming back from a business lands on the same list. `?open=12` starts with that business
 * open, in its own stage (the find box links there for team accounts).
 */
export default function Board({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error, refetch } = useApiResource(getListingsBoard);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  if (!data) {
    if (error) return <p className="font-body text-[14px] text-red-600">{error}</p>;
    return loading ? <p className="font-body text-[14px] text-[#596155]">Loading…</p> : null;
  }

  const groups = groupByStage(data);
  const asked = STAGES.find(({ stage }) => stage === searchParams.get("stage"))?.stage;
  const opened = data.find(({ business_id }) => String(business_id) === searchParams.get("open"));
  const stage = opened?.stage ?? asked ?? firstStage(groups, isAdmin);
  const { title, about } = STAGES.find((item) => item.stage === stage)!;
  const listings = groups[stage];

  function show(next: BoardStage) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("stage", next);
    params.delete("open");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}
      <div role="group" aria-label="Show listings that are" className="flex flex-wrap gap-2">
        {STAGES.map((item) => (
          <button
            key={item.stage}
            type="button"
            aria-pressed={item.stage === stage}
            onClick={() => show(item.stage)}
            className={`rounded-full border px-5 py-2 font-body font-semibold text-[14px] cursor-pointer transition-colors ${
              item.stage === stage ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#253022] hover:border-[#2c4a34]"
            }`}
          >
            {item.title} ({groups[item.stage].length})
          </button>
        ))}
      </div>

      <p className="font-body text-[14px] text-[#596155]">{about}</p>

      {listings.length === 0 ? (
        <p className="rounded-[16px] border border-[#dbe0d9] bg-white px-6 py-8 font-body text-[15px] text-[#596155]">None right now.</p>
      ) : (
        <div className="overflow-hidden rounded-[16px] border border-[#dbe0d9] bg-white">
          <div aria-hidden className={`hidden border-b border-[#dbe0d9] px-6 py-3 font-body font-semibold text-[13px] text-[#7a6a4d] ${COLUMNS}`}>
            <span>Business</span>
            <span>{stage === "live" ? "Still to add" : "Needed before it can go live"}</span>
            <span>Last contact</span>
          </div>
          <ul aria-label={title}>
            {listings.map((listing) => (
              <Row
                key={`${listing.business_id}${listing === opened ? "-opened" : ""}`}
                listing={listing}
                stage={stage}
                isAdmin={isAdmin}
                startOpen={listing === opened}
                onChanged={refetch}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Row({ listing, stage, isAdmin, startOpen, onChanged }: {
  listing: BoardListing;
  stage: BoardStage;
  isAdmin: boolean;
  startOpen: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (startOpen) row.current?.scrollIntoView({ block: "center" });
  }, [startOpen]);
  const canApprove = isAdmin && stage === "ready" && listing.submitted;
  return (
    <li ref={row} className="border-b border-[#ecece6] last:border-b-0">
      <div className={`flex flex-col gap-3 px-4 py-4 md:px-6 ${COLUMNS}`}>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-display font-bold text-[16px] text-[#253022]">
            {listing.name}
            <PremiumMark id={listing.business_id} />
          </span>
          <span aria-hidden className="h-[6px] w-full max-w-[200px] overflow-hidden rounded-full bg-[#e6e6e0]">
            <span className="block h-full rounded-full bg-[#2c4a34]" style={{ width: `${listing.percent}%` }} />
          </span>
          <span className="font-body text-[13px] text-[#596155]">{listing.percent}% filled in</span>
        </div>
        <Needs listing={listing} />
        <LastContact last={listing.last_contact} />
        <div className="flex flex-wrap items-center gap-3 md:justify-end">
          {canApprove && (
            <Link href="?tab=approve&type=listings" aria-label={`Approve ${listing.name}`} className={`${linkClass} font-body font-semibold text-[14px]`}>
              Approve
            </Link>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Close" : "Open"} ${listing.name}`}
            onClick={() => setOpen((v) => !v)}
            className={secondaryButton}
          >
            {open ? "Close" : "Open"}
          </button>
        </div>
      </div>
      {open && <Details listing={listing} stage={stage} isAdmin={isAdmin} onChanged={onChanged} />}
    </li>
  );
}

/** What keeps the listing from going live, by who can do it; or how many extras are left. */
function Needs({ listing }: { listing: BoardListing }) {
  const required = (items: BoardTodo[]) => items.filter((item) => item.required);
  const ours = required(listing.we_can_do);
  const theirs = required(listing.need_from_owner);
  const extras = listing.we_can_do.length + listing.need_from_owner.length - ours.length - theirs.length;
  if (ours.length + theirs.length === 0) {
    return <p className="font-body text-[14px] text-[#596155]">{extras ? `${extras} ${extras === 1 ? "extra" : "extras"}, nice to have` : "Nothing"}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {ours.length > 0 && <Chips label={WE_CAN} items={ours} />}
      {theirs.length > 0 && <Chips label={OWNER} items={theirs} />}
    </div>
  );
}

function LastContact({ last }: { last: BoardListing["last_contact"] }) {
  return (
    <p className="font-body text-[14px] text-[#423926]">
      <span className="text-[#596155] md:sr-only">Last contact: </span>
      {last ? (
        <>
          {last.source === "website" ? "Website email" : CHANNEL_LABELS[last.channel]}
          <span className="text-[#596155] md:block" title={formatDate(last.at)}>
            {" "}
            {daysAgo(last.at)}
          </span>
        </>
      ) : (
        "None yet"
      )}
    </p>
  );
}

function Details({ listing, stage, isAdmin, onChanged }: { listing: BoardListing; stage: BoardStage; isAdmin: boolean; onChanged: () => void }) {
  const extras = (items: BoardTodo[]) => items.filter((item) => !item.required);
  const ours = extras(listing.we_can_do);
  const theirs = extras(listing.need_from_owner);
  return (
    <div className="flex flex-col gap-4 border-t border-[#ecece6] bg-[#fdfcfa] px-4 py-5 md:px-6">
      <div className="flex flex-wrap gap-x-5 gap-y-2 font-body text-[14px]">
        {listing.instagram_url?.startsWith("https://") && (
          <a href={listing.instagram_url} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Open their Instagram
          </a>
        )}
        {stage === "live" && (
          <Link href={`/businesses/${listing.slug}`} className={linkClass}>
            See listing
          </Link>
        )}
        {isAdmin && (
          <Link href={`/admin/businesses/${listing.business_id}`} className={linkClass}>
            {stage === "ready" && !listing.submitted ? "Put live in admin" : "Change this listing"}
          </Link>
        )}
      </div>
      <ReachOwner contact={listing.contact} />
      {ours.length > 0 && <Chips label={`Extras: ${WE_CAN.toLowerCase()}`} items={ours} />}
      {theirs.length > 0 && <Chips label={`Extras: ${OWNER.toLowerCase()}`} items={theirs} />}
      <div className="flex flex-col gap-3">
        <p className="font-body text-[14px] text-[#596155]">
          Check the history before you reach out, then log what you did. Owners often answer an Instagram DM faster than an email.
        </p>
        <ContactHistory businessId={listing.business_id} businessName={listing.name} onChanged={onChanged} />
      </div>
    </div>
  );
}

/** Who the owner is and how to reach them, from the listing's own phone and email. */
function ReachOwner({ contact }: { contact: BoardListing["contact"] }) {
  if (!contact || (!contact.owner_first_name && !contact.phone && !contact.email)) return null;
  const formatted = contact.phone ? normalizePhoneForDisplay(contact.phone) : null;
  const phone = formatted?.ok ? formatted.value : contact.phone;
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 font-body text-[14px] text-[#596155]">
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
          className={item.required ? "rounded-full px-3 py-[2px] bg-[#f9dca4] text-[#423926]" : "rounded-full px-3 py-[2px] bg-[#f1ede4] text-[#596155]"}
        >
          {item.label}
          {item.required && <span className="sr-only"> (needed to go live)</span>}
        </span>
      ))}
    </div>
  );
}
