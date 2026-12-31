"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import BookVisit, { SETUP_INCLUDES, type PhotoVisit } from "@/components/visit/BookVisit";
import { useToken } from "@/lib/auth";
import type { Business } from "@/lib/directory";
import { getMe, type UserProfile } from "@/lib/users";
import { SETUP_FEE_ON } from "@/lib/visits";

/** What we already know, so booking is only picking a time. */
function contactFrom(business: Business, me: UserProfile | null): PhotoVisit["contact"] {
  const region = [business.state, business.zip].filter(Boolean).join(" ");
  return {
    name: me ? `${me.first_name} ${me.last_name}`.trim() : "",
    business_name: business.name,
    phone: me?.phone || business.phone || "",
    email: me?.email || business.email || "",
    address: business.address ? [business.address, business.city, region].filter(Boolean).join(", ") : "",
  };
}

/**
 * "Pick a time": our open times in a window over the listing, so an owner without photos books
 * a photo visit without leaving sign-up or writing an email (Tessa, Dec 2026).
 */
export default function BookPhotos() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="cursor-pointer font-semibold text-[#2c4a34] underline">
        Pick a time
      </button>
      {open && <BookingWindow onClose={() => setOpen(false)} />}
    </>
  );
}

function BookingWindow({ onClose }: { onClose: () => void }) {
  const token = useToken();
  const { business } = useBusiness();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Undefined until it's answered: the form starts filled in, so it waits. Null: fill it in by hand.
  const [me, setMe] = useState<UserProfile | null>();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // jsdom (tests) has no showModal; an open attribute shows it the same way there.
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (token ? getMe(token) : Promise.resolve(null))
      .catch(() => null)
      .then((profile) => {
        if (!cancelled) setMe(profile);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-32px)] w-[min(720px,calc(100vw-24px))] overflow-y-auto rounded-[16px] border border-[#dbe0d9] bg-white p-0 backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-7 p-5 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h2 id={titleId} className="font-display text-[24px] font-bold leading-tight text-[#423926]">
              Let us take your photos
            </h2>
            <p className="font-body text-[15px] leading-[1.5] text-[#596155]">
              Pick a time, and we&apos;ll take 10 to 20 professional photos and finish your listing for you.
              {!SETUP_FEE_ON && <strong className="font-semibold text-[#423926]"> It&apos;s free during the pilot.</strong>}
            </p>
            {/* After the pilot: what it costs and all it covers, before they pick a time. */}
            {SETUP_FEE_ON && (
              <div className="mt-2 flex flex-col gap-2 rounded-[12px] bg-[#f8f4ed] p-4 font-body text-[15px] leading-[1.5] text-[#423926]">
                <p className="font-semibold">Here&apos;s everything you get for $195:</p>
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {SETUP_INCLUDES.map(([what, more]) => (
                    <li key={what}>
                      <strong className="font-semibold">{what}</strong> {more}
                    </li>
                  ))}
                </ul>
                <p>You pay once. It&apos;s separate from your monthly plan.</p>
              </div>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[22px] text-[#423926] hover:bg-[#f8f4ed]">
            ×
          </button>
        </div>
        {me === undefined ? (
          <p className="font-body text-[14px] text-[#596155]">Finding open times…</p>
        ) : (
          <BookVisit
            photos={{
              place: business.address && business.location_types?.includes("storefront") ? "business" : "nest",
              contact: contactFrom(business, me),
              onDone: onClose,
            }}
          />
        )}
      </div>
    </dialog>
  );
}
