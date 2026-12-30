import Image from "next/image";
import ListingPhotoPlaceholder, { type PhotoReviewFlag } from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import type { ReactNode } from "react";
import { HERO_SIZES, heroShape, type HeroShape } from "@/lib/listing/hero";

const PILOT_BADGE = "/newpilotlogo.png";

// The frames: one markup for phone and computer, so the photo is in the page (and
// downloaded) once. The shapes must match HERO_FRAME in lib/listing/hero.ts, which the
// Adjust previews use.
const FRAME: Record<HeroShape, string> = {
  // Phone: a 4:3 card in the 16px margins. Computer: 16:9 across the page, at most 720px tall
  // (a height, not aspect-ratio plus max-height, which would narrow the frame instead).
  wide: "relative overflow-hidden mx-[16px] mt-[24px] aspect-[4/3] rounded-[12px] bg-[#c9d2cf] md:mx-[64px] md:mt-0 md:aspect-auto md:h-[min(720px,calc((100vw-128px)*9/16))]",
  // Phone: a 4:5 card in the 16px margins. Computer: 4:3, the right two thirds of the row.
  tall: "relative overflow-hidden mx-[16px] mt-[24px] aspect-[4/5] rounded-[12px] bg-[#c9d2cf] md:mx-0 md:mt-0 md:aspect-[4/3]",
};

/**
 * The big photo at the top of a listing (its main photo, or else its first gallery photo;
 * see chooseHero), with the pilot badge for pilot businesses. Without an approved photo
 * it shows the shared placeholder instead: "Photo in review" or "Photos coming soon".
 *
 * Its frame follows the photo's shape (heroShape). A tall photo takes the right two thirds
 * on a computer, with `beside` (the buttons, address and hours) to its left, from its top;
 * ListingIntro then shows only the name above it. The photo always fills its frame, and
 * its saved focal point ("Adjust") decides which part stays in view; without one, the middle.
 */
export default function HeroPhoto({
  name,
  photo,
  pilot,
  listing,
  beside,
  slot,
}: {
  name: string;
  photo: CardPhoto | null;
  pilot: boolean;
  listing: PhotoReviewFlag;
  /** Shown to the right of a tall photo on a computer. */
  beside?: ReactNode;
  /** While adding photos: fills the frame instead of the photo (EditableListing). */
  slot?: ReactNode;
}) {
  if (!photo && !slot) return <NoPhoto listing={listing} />;

  const shape = photo ? heroShape(photo) : "wide";
  const frame = (
    <div className={FRAME[shape]} data-hero={shape}>
      {/* The page's largest image: loaded first, never lazily. */}
      {slot ?? (photo && <StoredPhoto photo={photo} alt={`Photo of ${name}`} sizes={HERO_SIZES[shape]} important className="object-cover" />)}
      {pilot && <PilotBadge shape={shape} />}
    </div>
  );
  if (shape === "wide") return frame;

  return (
    // The details column sits left of the photo on a computer (Tessa, Dec 2026); the photo
    // comes first in the page so phones show it first and it stays the page's first image.
    <div className="md:mx-[64px] md:grid md:grid-cols-[1fr_2fr] md:gap-[56px]">
      <div className="md:order-2">{frame}</div>
      {beside && <div className="hidden md:order-1 md:flex md:flex-col md:justify-center">{beside}</div>}
    </div>
  );
}

// Smaller on the narrower tall frame, so it doesn't cover the photo.
const BADGE: Record<HeroShape, string> = {
  wide: "md:bottom-[24px] md:right-[40px] md:w-[292px] md:h-[248px]",
  tall: "md:bottom-[20px] md:right-[24px] md:w-[200px] md:h-[170px]",
};

function PilotBadge({ shape }: { shape: HeroShape }) {
  return (
    <div className={`absolute z-10 bottom-[8px] right-[8px] w-[96px] h-[82px] ${BADGE[shape]}`}>
      <Image
        src={PILOT_BADGE}
        alt="Pilot Business"
        fill
        sizes={shape === "wide" ? "(min-width: 768px) 292px, 96px" : "(min-width: 768px) 200px, 96px"}
        className="object-contain"
        style={{ transform: "rotate(2.97deg)" }}
      />
    </div>
  );
}

/** Where the hero goes, for a listing with no approved photo yet. */
function NoPhoto({ listing }: { listing: PhotoReviewFlag }) {
  return (
    <div className="px-[16px] md:px-[64px] pt-[24px]">
      <div className="relative h-[240px] md:h-[320px] rounded-[12px] overflow-hidden">
        <ListingPhotoPlaceholder listing={listing} size="hero" />
      </div>
    </div>
  );
}
