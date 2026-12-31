import Link from "next/link";
import { stockistHref, type LinkedListing, type Stockist } from "@/lib/listing/stockists";
import { WHERE_TO_FIND_US_ID } from "./FindUsAt";

const lineCls = "font-body text-[14px] md:text-[24px] text-[rgba(66,57,38,0.8)] leading-[1.6]";
const linkCls = "underline underline-offset-[3px] text-terracotta-ink hover:text-terracotta-hover transition-colors";

/** One place: a link to its CLF listing or website, else its name, with its note in brackets. */
function Place({ stockist }: { stockist: Stockist }) {
  const target = stockistHref(stockist);
  const note = stockist.note ? ` (${stockist.note})` : "";
  if (!target) return <>{stockist.name}{note}</>;
  return (
    <>
      {target.external ? (
        <a href={target.href} target="_blank" rel="noopener noreferrer" className={linkCls}>
          {stockist.name}
          <span className="sr-only"> (opens their website)</span>
        </a>
      ) : (
        <Link href={target.href} className={linkCls}>
          {stockist.name}
        </Link>
      )}
      {note}
    </>
  );
}

/**
 * "Where to find us": on a brand's listing, one line of links to the places that sell it,
 * under About (Tessa, Dec 2026: "It should just be a simple link", not a card per shop). The
 * same quiet line as a shop's "Local brands you'll find here". Places with no listing or
 * website ("Local pop-ups") are named without a link. Nothing when no places are listed.
 */
export function WhereToFindUs({ stockists, hasStorefront }: { businessName?: string; stockists: readonly Stockist[]; hasStorefront: boolean }) {
  if (stockists.length === 0) return null;
  const label = hasStorefront ? "Also find us at" : "Where to find us";
  return (
    <section id={WHERE_TO_FIND_US_ID} aria-label={label} className="bg-[#faf6e9] px-[16px] md:px-[64px] pb-[24px] md:pb-[40px] scroll-mt-[24px]">
      <p className={lineCls}>
        <span className="font-display font-bold text-[#423926]">{label}: </span>
        {stockists.map((stockist, i) => (
          <span key={`${i}-${stockist.name}`}>
            {i > 0 && (i === stockists.length - 1 ? " and " : ", ")}
            <Place stockist={stockist} />
          </span>
        ))}
      </p>
    </section>
  );
}

/**
 * "Local brands you'll find here": on a shop's listing, one quiet line of links under About,
 * above the photos (Tessa, Dec 2026: cards here "mess up all the spacing"). Nothing for a
 * shop that carries no listed brands.
 */
export function CarriedBrands({ brands }: { brands: readonly LinkedListing[] }) {
  if (brands.length === 0) return null;
  return (
    <section aria-label="Local brands you'll find here" className="bg-[#faf6e9] px-[16px] md:px-[64px] pb-[24px] md:pb-[40px]">
      <p className={lineCls}>
        <span className="font-display font-bold text-[#423926]">Local brands you&apos;ll find here: </span>
        {brands.map((brand, i) => (
          <span key={brand.slug}>
            {i > 0 && (i === brands.length - 1 ? " and " : ", ")}
            <Link href={`/businesses/${encodeURIComponent(brand.slug)}`} className={linkCls}>
              {brand.name}
            </Link>
          </span>
        ))}
      </p>
    </section>
  );
}
