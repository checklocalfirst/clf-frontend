"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import ListingPhotoPreview from "@/components/listing/ListingPhotoPreview";
import { getMyDiscounts, getMyServices, isDiscountRunning, type Discount } from "@/lib/business-dashboard";
import type { Service } from "@/lib/directory";
import { offeringNames } from "@/lib/listing/offerings";
import { ownerPhotosForPreview, withDrafts, type DraftPhoto } from "@/lib/listing/photoPreview";
import type { PhotoSpot } from "@/lib/photos/model";
import { useApiResource } from "@/lib/useApiResource";
import { usePhotoSpots } from "./PhotoSpotsProvider";

/**
 * Shows an owner their listing with the photos they've just picked in place, before they
 * send them. Photos already in review are in it too, so it's the listing they're building.
 */
export default function OwnerDraftPreview({ spot, drafts }: { spot: PhotoSpot; drafts: DraftPhoto[] }) {
  const { business } = useBusiness();
  const { photos } = usePhotoSpots();
  // Optional, like on the public page: the preview still shows without them.
  const { data: discounts } = useApiResource<Discount[]>((token) => getMyDiscounts(token, business.slug).catch(() => []), [business.slug]);
  const { data: services } = useApiResource<Service[]>((token) => getMyServices(token, business.slug).catch(() => []), [business.slug]);

  return (
    <ListingPhotoPreview
      listing={business}
      photos={withDrafts(ownerPhotosForPreview(photos ?? [], business.id), spot, drafts, business.id)}
      offerings={offeringNames(services ?? [])}
      discount={(discounts ?? []).find((d) => isDiscountRunning(d)) ?? null}
      spot={spot}
      showing={drafts[0]?.url ?? null}
      adding
    />
  );
}
