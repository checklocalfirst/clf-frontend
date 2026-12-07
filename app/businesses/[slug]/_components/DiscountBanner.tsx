import DiscountRedeemButton from "@/components/DiscountRedeemButton";

/** The member offer across the top: a scrolling ticker on desktop, one line on phones. */
export default function DiscountBanner({
  slug,
  discount,
}: {
  slug: string;
  discount: { id: number; description: string };
}) {
  return (
    <>
      <div className="hidden md:block relative bg-terracotta-ink h-[56px] overflow-hidden">
        <div className="absolute top-[15px] flex animate-marquee" style={{ width: "max-content" }} aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className="flex items-center shrink-0" style={{ width: "420px" }}>
              <span className="font-display font-bold text-[18px] text-white whitespace-nowrap">{discount.description}</span>
              <span className="inline-block w-[6px] h-[6px] rounded-full bg-white ml-[12px]" />
            </span>
          ))}
        </div>
        {/* The ticker repeats the offer 16 times; screen readers get it once. */}
        <p className="sr-only">{discount.description}</p>
        <div className="absolute inset-y-0 left-0 w-[70px] bg-gradient-to-r from-terracotta-ink to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-[222px] bg-gradient-to-l from-terracotta-ink to-transparent z-10 pointer-events-none" />
        <DiscountRedeemButton
          slug={slug}
          discountId={discount.id}
          // Hover darkens the text: fading the cream (as before) took it under AA.
          className="group absolute right-[22px] top-[11px] z-20 bg-[#faf6e9] rounded-full h-[34px] flex items-center px-[16px] cursor-pointer"
          textClassName="font-display font-bold text-[12px] text-terracotta-ink group-hover:text-terracotta-hover transition-colors whitespace-nowrap"
        />
      </div>
      <div className="md:hidden bg-[#253022] h-[40px] flex items-center justify-center gap-[8px] px-4">
        <p className="font-display font-bold text-[12px] text-[#faf6e9] text-center whitespace-nowrap overflow-hidden text-ellipsis">
          {discount.description}
        </p>
        <DiscountRedeemButton
          slug={slug}
          discountId={discount.id}
          className="flex-shrink-0 bg-[#faf6e9] rounded-full h-[26px] flex items-center px-[10px] cursor-pointer hover:opacity-90 transition-opacity"
          textClassName="font-display font-bold text-[10px] text-[#253022] whitespace-nowrap"
        />
      </div>
    </>
  );
}
