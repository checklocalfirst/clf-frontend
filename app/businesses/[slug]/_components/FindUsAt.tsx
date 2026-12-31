import Link from "next/link";
import { stockistHref, type Stockist } from "@/lib/listing/stockists";

/** The box shows this many places; more get a "See all" link down to the cards. */
const MAX_SHOWN = 4;

export const WHERE_TO_FIND_US_ID = "where-to-find-us";

const linkCls = "underline underline-offset-[3px] text-terracotta-ink hover:text-terracotta-hover transition-colors";

function Place({ stockist }: { stockist: Stockist }) {
  const target = stockistHref(stockist);
  if (!target) return <span className="text-[rgba(66,57,38,0.8)]">{stockist.name}</span>;
  if (target.external) {
    return (
      <a href={target.href} target="_blank" rel="noopener noreferrer" className={linkCls}>
        {stockist.name}
        <span aria-hidden="true"> ↗</span>
        <span className="sr-only"> (opens their website)</span>
      </a>
    );
  }
  return (
    <Link href={target.href} className={linkCls}>
      {stockist.name}
      <span aria-hidden="true"> →</span>
    </Link>
  );
}

/**
 * "Find us at": the local shops that carry this business, near the top of the listing, where a
 * storefront's address would be (Tessa, Dec 2026). A business that also has its own address
 * says "Also find us at". Each shop links to its CLF listing, or its website when it isn't on
 * CLF, and a note says where and when (a market's address and hours). The full list, with photos, is the "Where to find us" section further down.
 */
export default function FindUsAt({
  stockists,
  hasStorefront,
  centered = false,
  className = "",
}: {
  stockists: readonly Stockist[];
  hasStorefront: boolean;
  centered?: boolean;
  className?: string;
}) {
  if (stockists.length === 0) return null;
  const shown = stockists.slice(0, MAX_SHOWN);
  const more = stockists.length - shown.length;
  return (
    <section
      aria-label={hasStorefront ? "Also find us at" : "Find us at"}
      className={`bg-[#faf8f5] border border-[#dbe0d9] rounded-[12px] px-[20px] py-[16px] w-full max-w-[500px] ${centered ? "self-center" : ""} ${className}`}
      data-find-us-at=""
    >
      <h2 className="font-display font-bold text-[14px] md:text-[15px] tracking-[1.5px] text-[#423926] uppercase">
        {hasStorefront ? "Also find us at" : "Find us at"}
      </h2>
      <ul className="mt-[8px] flex flex-col gap-[6px] font-body text-[16px] md:text-[18px] leading-snug">
        {shown.map((stockist, i) => (
          <li key={`${stockist.name}-${i}`}>
            <Place stockist={stockist} />
            {stockist.note && (
              <span className="block text-[14px] md:text-[15px] text-[rgba(66,57,38,0.8)]">{stockist.note}</span>
            )}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <a href={`#${WHERE_TO_FIND_US_ID}`} className={`inline-block mt-[8px] font-body text-[14px] md:text-[15px] ${linkCls}`}>
          See all {stockists.length} places ↓
        </a>
      )}
    </section>
  );
}
