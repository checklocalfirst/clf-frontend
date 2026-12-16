import TextWithBreaks from "@/components/TextWithBreaks";

const FALLBACK = "No description provided yet.";

/** "About": the owner's description, at desktop and phone sizes. */
export default function AboutSection({ description }: { description: string | null }) {
  const text = description?.trim() || FALLBACK;
  return (
    <>
      {/* Heading on the left third, the words in the right two thirds: lined up with the
          tall hero photo's columns, at a comfortable line length (Tessa, Dec 2026). */}
      <div className="hidden md:grid grid-cols-[1fr_2fr] gap-[56px] bg-[#faf6e9] px-[64px] pt-[64px] pb-[64px]">
        <h2 className="font-display font-bold text-[64px] text-[#423926] tracking-[0.64px] leading-none">ABOUT</h2>
        <p className="font-body text-[20px] text-[rgba(66,57,38,0.8)] leading-[1.6] max-w-[860px]">
          <TextWithBreaks text={text} />
        </p>
      </div>
      <div className="md:hidden px-[16px] pt-[32px] pb-[32px]">
        <h2 className="font-display font-bold text-[26px] text-[#423926] tracking-[0.26px] leading-none">ABOUT</h2>
        <p className="font-body text-[12px] text-[rgba(66,57,38,0.8)] leading-[22px] mt-[20px]">
          <TextWithBreaks text={text} />
        </p>
      </div>
    </>
  );
}
