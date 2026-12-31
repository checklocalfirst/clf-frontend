import type { ReactNode } from "react";
import StoredPhoto from "@/components/photos/StoredPhoto";
import TextWithBreaks from "@/components/TextWithBreaks";
import type { CardPhoto } from "@/lib/directory";

const FALLBACK = "No description provided yet.";

/**
 * "About": the owner's description, at desktop and phone sizes. On a computer, a listing
 * with a feature photo (API 060: usually the outside of the shop, else its first gallery
 * photo, chosen by ListingSections) shows it beside the words, square, on the left; without one, the heading sits on top and the words run across the page
 * in two columns, so a long description leaves no empty space (Tessa, Dec 2026). Phones never
 * show the feature photo here: it leads their photo row instead (BusinessGallery).
 */
export default function AboutSection({
  description,
  note,
  featurePhoto = null,
  featureSlot,
  businessName,
}: {
  description: string | null;
  /** While adding photos: says the words are an example. */
  note?: ReactNode;
  featurePhoto?: CardPhoto | null;
  /** While adding photos: fills the photo's frame instead (EditableListing). */
  featureSlot?: ReactNode;
  businessName: string;
}) {
  const text = description?.trim() || FALLBACK;
  const heading = <h2 className="font-display font-bold text-[64px] text-[#423926] tracking-[0.64px] leading-none">ABOUT</h2>;
  return (
    <>
      {featureSlot || featurePhoto ? (
        <div className="hidden md:grid grid-cols-[1fr_2fr] items-center gap-[72px] bg-[#faf6e9] px-[64px] pt-[64px] pb-[48px]" data-about-feature="">
          <div className="relative aspect-square rounded-[12px] overflow-hidden bg-[#c9d2cf]">
            {featureSlot ?? (featurePhoto && <StoredPhoto photo={featurePhoto} alt={`${businessName} feature photo`} sizes="calc((100vw - 200px) / 3)" />)}
          </div>
          <div>
            {heading}
            {note}
            <p className="font-body text-[20px] text-[rgba(66,57,38,0.8)] leading-[1.6] mt-[40px] max-w-[860px]">
              <TextWithBreaks text={text} />
            </p>
          </div>
        </div>
      ) : (
        <div className="hidden md:block bg-[#faf6e9] px-[64px] pt-[64px] pb-[48px]">
          {heading}
          {note}
          <p className="font-body text-[20px] text-[rgba(66,57,38,0.8)] leading-[1.6] mt-[40px] columns-2 gap-[72px]">
            <TextWithBreaks text={text} />
          </p>
        </div>
      )}
      <div className="md:hidden px-[16px] pt-[32px] pb-[32px]">
        <h2 className="font-display font-bold text-[26px] text-[#423926] tracking-[0.26px] leading-none">ABOUT</h2>
        {note}
        <p className="font-body text-[12px] text-[rgba(66,57,38,0.8)] leading-[22px] mt-[20px]">
          <TextWithBreaks text={text} />
        </p>
      </div>
    </>
  );
}
