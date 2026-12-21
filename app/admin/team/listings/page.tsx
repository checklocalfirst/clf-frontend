"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { normalizePhoneForDisplay } from "@/lib/normalize";
import ContactHistory from "@/components/team/ContactHistory";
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

/**
 * The listings board: every business, grouped by where its listing is, with what it's
 * waiting on. Team accounts see business names and the parts still to do, never owners'
 * private details. Admins also get a link to each listing's admin page.
 */
export default function ListingsBoardPage() {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const { data, loading, error, refetch } = useApiResource(getListingsBoard);
  const groups = data ? groupByStage(data) : null;

  return (
    <div className="flex flex-col gap-6 max-w-[900px]">
      <div className="flex flex-col gap-2">
        <Link href="/admin/team" className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors w-fit">
          ← Back to Team home
        </Link>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Listings board</h2>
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
        <span className="font-display font-bold text-[15px] text-[#423926]">{listing.name}</span>
        <span className="flex flex-wrap gap-x-4 font-body text-[13px]">
          <span className="text-[#596155]">{listing.percent}% filled in</span>
          {stage === "live" && (
            <Link href={`/businesses/${listing.slug}`} className={linkClass}>
              See listing
            </Link>
          )}
          {isAdmin && (
            <Link href={`/admin/businesses/${listing.business_id}`} className={linkClass}>
              Open in admin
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
