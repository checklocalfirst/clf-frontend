"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PremiumMark from "@/components/admin/PremiumMark";
import { formatDate } from "@/lib/dates";
import { normalizePhoneForDisplay } from "@/lib/normalize";
import { BusinessCard } from "@/components/admin/look/cards";
import { useBusinessPhotos } from "@/components/admin/look/photos";
import { lookText, lookTitle, pillPrimary, pillSecondary } from "@/components/admin/look/styles";
import {
  lastContactLabel,
  daysAgo,
  firstStage,
  groupByStage,
  STAGES,
  type BoardListing,
  type BoardStage,
  type BoardTodo,
} from "@/lib/team/listingsBoard";
import ContactHistory from "./ContactHistory";
import { linkClass } from "./social/shared";

export interface BoardResource {
  data: BoardListing[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

const WE_CAN = "We can do it";
const OWNER = "Need from the owner";

/**
 * One card per business, closest to done first, one stage at a time (Tessa, 2027-01-01). "Open" shows how to
 * reach the owner, the extras and the contact history. The stage is kept in `?stage=`, so
 * coming back from a business lands on the same list. `?open=12` starts with that business
 * open, in its own stage (the find box links there for team accounts).
 */
export default function Board({ isAdmin, board }: { isAdmin: boolean; board: BoardResource }) {
  const { data, loading, error, refetch } = board;
  const photos = useBusinessPhotos();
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
  const listings = [...groups[stage]].sort((a, b) => b.percent - a.percent);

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

      <div>
        <h3 className={lookTitle}>{title}</h3>
        <p className={lookText}>{about}</p>
      </div>

      {listings.length === 0 ? (
        <p className="rounded-[22px] border border-[#ebe4d0] bg-white px-6 py-8 font-body text-[15px] text-[#596155]">None right now.</p>
      ) : (
        <ul aria-label={title} className="grid grid-flow-row-dense grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">
          {listings.map((listing) => (
            <Item
              key={`${listing.business_id}${listing === opened ? "-opened" : ""}`}
              listing={listing}
              photo={photos.byId.get(listing.business_id)}
              stage={stage}
              isAdmin={isAdmin}
              startOpen={listing === opened}
              onChanged={refetch}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Item({ listing, photo, stage, isAdmin, startOpen, onChanged }: {
  listing: BoardListing;
  photo?: string | null;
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
    <li ref={row} className={open ? "col-span-full" : ""}>
      <BusinessCard id={listing.business_id} url={photo} wide={open} label={stage === "live" ? "Live" : stage === "ready" ? "Ready" : undefined}>
        <h4 className="font-body font-bold text-[18px] leading-[1.25] text-[#253022]">
          {listing.name}
          <PremiumMark id={listing.business_id} />
        </h4>
        <span aria-hidden className="h-[9px] w-full max-w-[420px] overflow-hidden rounded-full bg-[#e9e2cd]">
          <span className="block h-full rounded-full bg-[#2c4a34]" style={{ width: `${listing.percent}%` }} />
        </span>
        <span className="font-body font-semibold text-[15px] text-[#423926]">{listing.percent}% there</span>
        <Needs listing={listing} />
        <LastContact last={listing.last_contact} />
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          {canApprove && (
            <Link href="?tab=approve&type=listings" aria-label={`Approve ${listing.name}`} className={pillPrimary}>
              Approve
            </Link>
          )}
          <button type="button" aria-expanded={open} aria-label={`${open ? "Close" : "Open"} ${listing.name}`} onClick={() => setOpen((v) => !v)} className={pillSecondary}>
            {open ? "Close" : "Open"}
          </button>
        </div>
        {open && <Details listing={listing} stage={stage} isAdmin={isAdmin} onChanged={onChanged} />}
      </BusinessCard>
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
    return <p className="font-body text-[14px] text-[#596155]">{extras ? `${extras} ${extras === 1 ? "extra" : "extras"}, nice to have` : "Everything is here!"}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {ours.length > 0 && <Chips label={WE_CAN} items={ours} />}
      {theirs.length > 0 && <Chips label={OWNER} items={theirs} owner />}
    </div>
  );
}

function LastContact({ last }: { last: BoardListing["last_contact"] }) {
  return (
    <p className="font-body text-[14px] text-[#423926]">
      <span className="text-[#596155]">Last contact: </span>
      {last ? (
        <>
          {lastContactLabel(last)}
          <span className="text-[#596155]" title={formatDate(last.at)}>
            {" "}
            {daysAgo(last.at)}
          </span>
        </>
      ) : (
        "none yet"
      )}
    </p>
  );
}

function Details({ listing, stage, isAdmin, onChanged }: { listing: BoardListing; stage: BoardStage; isAdmin: boolean; onChanged: () => void }) {
  const extras = (items: BoardTodo[]) => items.filter((item) => !item.required);
  const ours = extras(listing.we_can_do);
  const theirs = extras(listing.need_from_owner);
  return (
    <div className="flex flex-col w-full gap-4 border-t border-[#eee7d4] pt-5 mt-3">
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
      {theirs.length > 0 && <Chips label={`Extras: ${OWNER.toLowerCase()}`} items={theirs} owner />}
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

/** Needed before the listing can go live: gold is something we can do, rust is up to the owner. Gray ones are extras. */
function Chips({ label, items, owner = false }: { label: string; items: BoardTodo[]; owner?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 font-body text-[13px]">
      <span className="text-[#596155]">{label}:</span>
      {items.map((item) => (
        <span
          key={item.label}
          className={item.required ? `rounded-full px-3 py-[2px] font-semibold ${owner ? "bg-[#a8552f] text-white" : "bg-[#f3d9a4] text-[#423926]"}` : "rounded-full px-3 py-[2px] bg-[#f1ede4] text-[#596155]"}
        >
          {item.label}
          {item.required && <span className="sr-only"> (needed to go live)</span>}
        </span>
      ))}
    </div>
  );
}
