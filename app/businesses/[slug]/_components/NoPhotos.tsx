import ListingPhotoPlaceholder, { type PhotoReviewFlag } from "@/components/listing/ListingPhotoPlaceholder";

/**
 * Where the gallery would be, for a listing with no approved photos yet: "Photo in review"
 * or "Photos coming soon" (the shared placeholder decides which).
 */
export default function NoPhotos({ listing }: { listing: PhotoReviewFlag }) {
  return (
    <div className="px-[16px] md:px-[64px] pt-[24px]">
      <div className="relative h-[200px] md:h-[320px] rounded-[12px] overflow-hidden">
        <ListingPhotoPlaceholder listing={listing} size="hero" />
      </div>
    </div>
  );
}
