import Image from "next/image";
import ListingPhotoPlaceholder, { type PhotoReviewFlag } from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { heroLayout } from "@/lib/listing/hero";

const PILOT_BADGE = "/newpilotlogo.png";

// Phone: a 240px rounded card inside the page margins. From md: a full-width 560px band.
// One markup for both, so the photo is in the page (and downloaded) once. The heights
// must match HERO_HEIGHT in lib/listing/hero.ts, which works out `sizes` from them.
const FRAME =
  "relative overflow-hidden mx-[16px] mt-[24px] h-[240px] rounded-[12px] bg-[#c96f47] md:mx-0 md:mt-0 md:h-[560px] md:rounded-none md:bg-[#b7a78c]";

/**
 * The big photo at the top of a listing (its main photo, or else its first gallery photo;
 * see chooseHero), with the pilot badge for pilot businesses. Without an approved photo
 * it shows the shared placeholder instead: "Photo in review" or "Photos coming soon".
 *
 * Wide, large photos fill the band. Others are shown whole over a blurred copy of
 * themselves (heroLayout), so a portrait isn't cut down to a strip of its middle.
 */
export default function HeroPhoto({
  name,
  photo,
  pilot,
  listing,
}: {
  name: string;
  photo: CardPhoto | null;
  pilot: boolean;
  listing: PhotoReviewFlag;
}) {
  if (!photo) return <NoPhoto listing={listing} />;

  const layout = heroLayout(photo);
  // The page's largest image: loaded first, never lazily.
  const image = (className: string) => (
    // Only a cropped photo has anything to frame; one shown whole ignores its focal point.
    <StoredPhoto photo={photo} alt={`Photo of ${name}`} sizes={layout.sizes} important className={className} focus={layout.fit === "cover"} />
  );

  return (
    <div className={FRAME} data-hero-fit={layout.fit}>
      {layout.fit === "cover" ? (
        image("object-cover")
      ) : (
        <>
          <Backdrop photo={photo} />
          <div className="absolute inset-0 flex items-center justify-center">
            {/* Sized from the photo's stored shape; a photo without one gets the whole band. */}
            <div className={layout.box ? "relative h-full" : "relative h-full w-full"} style={layout.box}>
              {image("object-contain")}
            </div>
          </div>
        </>
      )}
      {pilot && <PilotBadge />}
    </div>
  );
}

/**
 * The photo again, blurred and dimmed, filling the band behind a photo shown whole. Made
 * from the stored 12px preview, or else the smallest optimised size (128px): never a
 * second full-size download.
 */
function Backdrop({ photo }: { photo: CardPhoto }) {
  const className = "absolute inset-0 h-full w-full object-cover scale-125 blur-2xl brightness-[0.7]";
  return photo.blur_data_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- an inline 12px preview: nothing to optimise
    <img src={photo.blur_data_url} alt="" aria-hidden="true" data-hero-backdrop="" className={className} />
  ) : (
    <Image src={photo.url} unoptimized={skipsImageOptimiser(photo.url)} alt="" aria-hidden="true" data-hero-backdrop="" width={64} height={64} className={className} />
  );
}

function PilotBadge() {
  return (
    <div className="absolute z-10 bottom-[8px] right-[8px] w-[96px] h-[82px] md:bottom-[24px] md:right-[40px] md:w-[292px] md:h-[248px]">
      <Image
        src={PILOT_BADGE}
        alt="Pilot Business"
        fill
        sizes="(min-width: 768px) 292px, 96px"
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
