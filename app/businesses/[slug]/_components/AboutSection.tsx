import TextWithBreaks from "@/components/TextWithBreaks";

const FALLBACK = "No description provided yet.";

/** "About": the owner's description, at desktop and phone sizes. */
export default function AboutSection({ description }: { description: string | null }) {
  const text = description?.trim() || FALLBACK;
  return (
    <>
      {/* Heading on top, the words across the page in two columns, so a long description
          leaves no empty space beside it (Tessa picked this, Dec 2026). */}
      <div className="hidden md:block bg-[#faf6e9] px-[64px] pt-[64px] pb-[48px]">
        <h2 className="font-display font-bold text-[64px] text-[#423926] tracking-[0.64px] leading-none">ABOUT</h2>
        <p className="font-body text-[20px] text-[rgba(66,57,38,0.8)] leading-[1.6] mt-[40px] columns-2 gap-[72px]">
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
