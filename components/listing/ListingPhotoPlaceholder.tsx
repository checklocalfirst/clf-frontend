/**
 * What a listing card, thumbnail or hero shows when the business has no approved photo
 * yet (PLAN §10.3). Clay's wording: if the owner has uploaded a photo that the team is
 * still reviewing, say so ("Photo in review"); otherwise "Photos coming soon".
 *
 * Use this everywhere a listing photo can be missing, so the rule lives in one place.
 * Place it inside the photo box (which must be `relative`); it fills the box.
 */

/** The public read's flag (`has_photos_in_review`); a missing flag means no. */
export interface PhotoReviewFlag {
  has_photos_in_review?: boolean | null;
}

export function photoPlaceholderText(listing: PhotoReviewFlag): string {
  return listing.has_photos_in_review === true ? "Photo in review" : "Photos coming soon";
}

const SIZES = {
  /** Tiny list thumbnails: the words don't fit, so they're for screen readers and hover. */
  thumb: { text: "sr-only", icon: 20 },
  card: { text: "font-display font-bold text-[11px] md:text-[13px] tracking-[1px] uppercase", icon: 28 },
  hero: { text: "font-display font-bold text-[14px] md:text-[18px] tracking-[1.5px] uppercase", icon: 40 },
} as const;

export default function ListingPhotoPlaceholder({
  listing,
  size = "card",
}: {
  listing: PhotoReviewFlag;
  size?: keyof typeof SIZES;
}) {
  const text = photoPlaceholderText(listing);
  const style = SIZES[size];
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#e8ebe6] text-[#596155] p-2 text-center"
      title={size === "thumb" ? text : undefined}
    >
      <svg width={style.icon} height={style.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="9" cy="10" r="1.6" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className={style.text}>{text}</span>
    </div>
  );
}
