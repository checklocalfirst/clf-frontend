import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import TextWithBreaks from "@/components/TextWithBreaks";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";


/** The owner's portrait on a computer: a plain rounded square, up to 600px, shown as framed (Adjust). */
function OwnerPortrait({ photoUrl, photoStyle, alt, slot }: { photoUrl: string | null; photoStyle?: CSSProperties; alt: string; slot?: ReactNode }) {
  return (
    <div className="relative w-full max-w-[600px] justify-self-end aspect-square rounded-[12px] overflow-hidden bg-[#c9d2cf]">
      {slot ?? (photoUrl && <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={alt} fill sizes="(min-width: 1400px) 600px, 45vw" className="object-cover" style={photoStyle} />)}
    </div>
  );
}

/**
 * "Meet the owner": the owner's bio, with their approved portrait beside it. Without a
 * portrait (none yet, or still in review) the bio stands on its own.
 */
export default function OwnerSection({
  bio,
  note,
  photoUrl,
  photoStyle,
  photoSlot,
  businessName,
  multipleOwners = false,
}: {
  bio: string;
  /** While adding photos: says the words are an example. */
  note?: ReactNode;
  photoUrl: string | null;
  /** How the square frame shows the portrait (focusStyle: focal point and zoom; API 056/057). */
  photoStyle?: CSSProperties;
  /** While adding photos: fills the portrait's frame instead (EditableListing). */
  photoSlot?: (where: "computer" | "phone") => ReactNode;
  /** For the portrait's alt text: "<business> owner". */
  businessName: string;
  /** The owner ticked "more than one owner" (API 059): "Meet the owners". */
  multipleOwners?: boolean;
}) {
  const HEADING = multipleOwners ? "Meet the Owners" : "Meet the Owner";
  const photoAlt = `${businessName} ${multipleOwners ? "owners" : "owner"}`;
  const bioText = <TextWithBreaks text={bio} />;

  if (!photoUrl && !photoSlot) {
    return (
      <>
        <div className="hidden md:block bg-forest py-20 page-x">
          <h2 className="font-display font-bold text-[40px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>
          <p className="font-body text-[20px] 2xl:text-[22px] text-cream-warm leading-[1.6] mt-6 max-w-[880px]">{bioText}</p>
        </div>
        <div className="md:hidden bg-forest px-[16px] py-14">
          <h2 className="font-display font-bold text-[28px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>
          <p className="font-body text-[19px] text-cream-warm leading-[1.6] mt-5">{bioText}</p>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Text on the left, the portrait large on the right (Tessa, Dec 2026). A long bio
          just makes the text column taller: the photo stays beside it, centered. */}
      <div className="hidden md:grid grid-cols-2 items-center gap-[72px] bg-forest page-x py-20">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-[40px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>
          {note}
          <p className="font-body text-[20px] 2xl:text-[22px] text-cream-warm leading-[1.6] mt-6">{bioText}</p>
        </div>
        <OwnerPortrait photoUrl={photoUrl} photoStyle={photoStyle} alt={photoAlt} slot={photoSlot?.("computer")} />
      </div>

      <div className="md:hidden bg-forest px-[16px] py-14">
        <h2 className="font-display font-bold text-[28px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>
        <div className="relative mt-[16px] aspect-square bg-[#c9d2cf] rounded-[12px] overflow-hidden">
          {photoSlot ? photoSlot("phone") : photoUrl && <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={photoAlt} fill sizes="calc(100vw - 32px)" className="object-cover" style={photoStyle} />}
        </div>
        {note}
        <p className="font-body text-[19px] text-cream-warm leading-[1.6] mt-5">{bioText}</p>
      </div>
    </>
  );
}
