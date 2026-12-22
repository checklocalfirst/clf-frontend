"use client";

import ListingSections from "@/app/businesses/[slug]/_components/ListingSections";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import ListingPreview from "@/components/listing/ListingPreview";
import { OwnerPhotoPromptCard } from "@/components/listing/OwnerPhotoPrompt";
import { getMyDiscounts, getMyServices, type Discount } from "@/lib/business-dashboard";
import { getBusinessPhotos, type Photo, type Service } from "@/lib/directory";
import { offeringNames } from "@/lib/listing/offerings";
import { notLiveNote, previewPhotos } from "@/lib/listing/preview";
import { readOwnerListing } from "@/lib/listing/types";
import type { OwnerPhoto } from "@/lib/photos/model";
import { listOwnerPhotos } from "@/lib/photos/ownerPhotos";
import { useApiResource } from "@/lib/useApiResource";

function isCurrentlyActive(d: Discount, now: Date): boolean {
  if (!d.active) return false;
  if (d.starts_at && new Date(d.starts_at) > now) return false;
  if (d.expires_at && new Date(d.expires_at) < now) return false;
  return true;
}

/**
 * The owner's private preview of their listing: the public page's own sections
 * (ListingSections), so it shows exactly what customers see. Only what the owner shows
 * (phone, email, hours, street address), approved photos only, and only a currently
 * active offer. Its buttons don't count clicks or save anything (ListingPreview).
 */
export default function MyListingPreviewPage() {
  const { business } = useBusiness();
  const listing = readOwnerListing(business);

  const { data: ownerPhotos, loading: ownerPhotosLoading } = useApiResource<OwnerPhoto[]>(
    (token) => listOwnerPhotos(token, business.slug),
    [business.slug]
  );
  const { data: discounts, loading: discountsLoading } = useApiResource<Discount[]>(
    (token) => getMyDiscounts(token, business.slug),
    [business.slug]
  );
  // Optional, like on the public page: the preview still shows without them.
  const { data: services, loading: servicesLoading } = useApiResource<Service[]>(
    (token) => getMyServices(token, business.slug).catch(() => []),
    [business.slug]
  );
  // A live listing's public photos: what customers see, full size, with stored size and
  // blur. Before it's live the public photo route has none to give.
  const live = business.status === "approved" && business.has_approved_photos !== false;
  const { data: publicPhotos, loading: publicPhotosLoading } = useApiResource<Photo[]>(
    () => (live ? getBusinessPhotos(business.slug).catch(() => []) : Promise.resolve([])),
    [business.slug, live]
  );
  const loading =
    (ownerPhotosLoading && !ownerPhotos) || (discountsLoading && !discounts) || (publicPhotosLoading && !publicPhotos) || (servicesLoading && !services);

  const photos = previewPhotos(publicPhotos ?? [], ownerPhotos ?? [], business.id);
  const inReview = (ownerPhotos ?? []).some((p) => p.status === "pending");
  // The same "currently active, in-window" rule the public discounts route applies.
  const offer = (discounts ?? []).find((d) => isCurrentlyActive(d, new Date())) ?? null;
  const note = notLiveNote(listing);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Preview My Listing</h2>
        <p className="font-body text-[13px] text-[#596155] mt-1">
          This is a private preview of what customers see on your public page: approved photos only, and only a
          currently active discount. Photos in review show here once they&apos;re approved.
        </p>
      </div>

      {note && (
        <div className="bg-[#faf6e9] border border-[#b7a78c] rounded-[12px] px-5 py-4">
          <p className="font-body text-[13px] text-[#423926]">
            <strong>{note}</strong> Until it&apos;s live, this preview is the only way to see your listing.
          </p>
          {listing.changes_requested?.note && (
            <p className="font-body text-[13px] text-[#423926] mt-2 whitespace-pre-line">
              Note from our team: {listing.changes_requested.note}
            </p>
          )}
        </div>
      )}

      {loading ? (
        <p className="font-body text-[14px] text-[#596155]">Loading preview…</p>
      ) : (
        <div className="border border-[#dbe0d9] rounded-[16px] overflow-hidden bg-[#faf6e9]">
          <ListingPreview>
            <ListingSections
              listing={{ ...business, has_photos_in_review: inReview }}
              photos={photos}
              offerings={offeringNames(services ?? [])}
              discount={offer}
              afterHero={
                photos.length === 0 && (
                  <div className="px-[16px] pt-[24px] md:px-[64px]">
                    <OwnerPhotoPromptCard inReview={inReview} />
                  </div>
                )
              }
            />
          </ListingPreview>
        </div>
      )}
    </div>
  );
}
