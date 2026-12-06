"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth, type AuthUser } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business-dashboard";
import type { OwnerBusiness } from "@/lib/directory";
import { MAIN_SPOT, PHOTO_REVIEW_HELP, spotAnchor } from "@/lib/photos/model";

/** Where "Upload photos" goes: the main photo spot on the owner's photos page. */
export const MAIN_PHOTO_UPLOAD_HREF = `/dashboard/photos#${spotAnchor(MAIN_SPOT)}`;

const primaryLinkCls =
  "self-start rounded-[8px] bg-[#2c4a34] px-6 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022]";
const secondaryLinkCls = "self-start font-body text-[14px] text-[#2c4a34] underline hover:text-[#253022]";

/**
 * What an owner sees where their listing's photo would be, when it has no approved photo:
 * an invitation to upload, or word that their photo is in review. Visitors never see this;
 * they get the neutral placeholder. Copy follows PLAN §10.3a: no names, no time promises.
 */
export function OwnerPhotoPromptCard({ inReview }: { inReview: boolean }) {
  return (
    <section
      aria-labelledby="owner-photo-prompt"
      className="flex flex-col gap-2 rounded-[12px] border border-[#dbe0d9] bg-white p-4 shadow-sm md:p-5"
    >
      <h2 id="owner-photo-prompt" className="font-display text-[18px] font-bold text-[#423926]">
        {inReview ? "Your photo is in review" : "Add a photo to your listing"}
      </h2>
      <p className="font-body text-[14px] text-[#596155]">
        {inReview
          ? PHOTO_REVIEW_HELP
          : "Listings with photos stand out. Start with a main photo: it's the first thing people see."}
      </p>
      {inReview ? (
        <Link href="/dashboard/photos" className={secondaryLinkCls}>
          Manage photos
        </Link>
      ) : (
        <Link href={MAIN_PHOTO_UPLOAD_HREF} className={primaryLinkCls}>
          Upload photos
        </Link>
      )}
      <p className="font-body text-[12px] text-[#596155]">Only you can see this.</p>
    </section>
  );
}

/**
 * Whether to ask GET /businesses/me for this signed-in person. Any account type can own a
 * business (an admin can), and ownership itself is decided by the answer's slug below.
 * Kept as one function so the shared canUseBusinessDashboard(user) can replace it.
 */
function mayOwnABusiness(user: AuthUser): boolean {
  return Boolean(user.access_token);
}

/**
 * The owner's prompt on their public listing page. The page is cached and the same for
 * everyone, so the owner check happens here, after hydration: one GET /businesses/me for a
 * signed-in person, and nothing at all (no flash) for visitors or anyone who doesn't own
 * this listing.
 *
 * The owner's own business also carries fresh photo flags, which win over the cached
 * page's; the page's are only a fallback for an older API.
 */
export default function OwnerPhotoPrompt({
  slug,
  hasApprovedPhotos,
  inReview,
}: {
  slug: string;
  hasApprovedPhotos: boolean;
  inReview: boolean;
}) {
  const { user } = useAuth();
  // Whose business it is, so an answer that arrives after switching accounts is ignored.
  const [own, setOwn] = useState<{ userId: string; business: OwnerBusiness } | null>(null);
  // A refreshed token changes `user`; this keeps it to one request per signed-in account.
  const askedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!user || !mayOwnABusiness(user) || askedFor.current === user.user_id) return;
    const userId = user.user_id;
    askedFor.current = userId;
    // Not cancelled when `user` changes: a token refresh mustn't drop the one answer.
    getMyBusiness(user.access_token)
      .then((business) => setOwn({ userId, business }))
      // No business (a 404 for most accounts), or offline: the visitor view is right.
      .catch(() => {});
  }, [user]);

  const business = own && user && own.userId === user.user_id ? own.business : null;
  if (!business || business.slug !== slug) return null;
  if (business.has_approved_photos ?? hasApprovedPhotos) return null;

  return (
    <div className="px-[16px] pt-[24px] md:px-[64px]">
      <OwnerPhotoPromptCard inReview={business.has_photos_in_review ?? inReview} />
    </div>
  );
}
