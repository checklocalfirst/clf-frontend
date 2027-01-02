import DiscountRedeemButton from "@/components/DiscountRedeemButton";

/** Each copy of the offer on the ticker: this wide, or wider when the words need it. */
const COPY_WIDTH = 420;
/** One loop of the ticker for a short offer (--animate-marquee). */
const LOOP_SECONDS = 28;

/** A long offer makes a longer ticker, so it gets more time: every offer moves at about the same speed. */
function loopSeconds(offer: string): number {
  const estimatedWidth = offer.length * 10 + 60;
  return Math.round(LOOP_SECONDS * Math.max(1, estimatedWidth / COPY_WIDTH));
}

/** The member offer across the top: a scrolling ticker on desktop, the offer and its button on phones. */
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
        <div className="absolute top-[15px] flex animate-marquee" style={{ width: "max-content", animationDuration: `${loopSeconds(discount.description)}s` }} aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className="flex items-center shrink-0 pr-10" style={{ minWidth: COPY_WIDTH }}>
              <span className="font-display font-bold text-[18px] text-white whitespace-nowrap">{discount.description}</span>
              <span className="inline-block w-[6px] h-[6px] rounded-full bg-white ml-[12px]" />
            </span>
          ))}
        </div>
        {/* The ticker repeats the offer 16 times; screen readers get it once. */}
        <p className="sr-only">{discount.description}</p>
        <div className="absolute inset-y-0 left-0 w-[70px] bg-gradient-to-r from-terracotta-ink to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-[340px] bg-gradient-to-l from-terracotta-ink from-70% to-transparent z-10 pointer-events-none" />
        <DiscountRedeemButton
          slug={slug}
          discountId={discount.id}
          // Hover darkens the text: fading the cream (as before) took it under AA.
          className="group absolute right-[22px] top-[8px] z-20 bg-[#faf6e9] rounded-full h-[40px] flex items-center px-[20px] cursor-pointer"
          textClassName="font-display font-bold text-[16px] text-terracotta-ink group-hover:text-terracotta-hover transition-colors whitespace-nowrap"
        />
      </div>
      <div className="md:hidden bg-terracotta-ink flex items-center justify-center gap-3 px-4 py-2.5">
        <p className="font-display font-bold text-[18px] leading-[1.25] text-white text-balance">
          {discount.description}
        </p>
        <DiscountRedeemButton
          slug={slug}
          discountId={discount.id}
          signUpLabel="Sign Up to Use"
          className="flex-shrink-0 bg-[#faf6e9] rounded-full h-[44px] flex items-center px-4 cursor-pointer hover:opacity-90 transition-opacity"
          textClassName="font-display font-bold text-[16px] text-terracotta-ink whitespace-nowrap"
        />
      </div>
    </>
  );
}
