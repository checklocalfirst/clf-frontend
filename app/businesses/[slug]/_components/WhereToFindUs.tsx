import Link from "next/link";
import { joinNames, listingSubtitle, splitStockists, stockistHref, type LinkedListing, type Stockist } from "@/lib/listing/stockists";
import { WHERE_TO_FIND_US_ID } from "./FindUsAt";
import PlaceCards, { type PlaceCard } from "./PlaceCards";

function stockistCard(stockist: Stockist, index: number): PlaceCard {
  const target = stockistHref(stockist)!;
  const { listing } = stockist;
  const subtitle = [listing ? listingSubtitle(listing) : "", stockist.note ?? ""].filter(Boolean).join(" · ");
  return { key: `${index}-${stockist.name}`, name: stockist.name, subtitle, photo: listing?.primary_photo ?? null, href: target.href, external: target.external };
}

/**
 * "Where to find us": a card for each local shop that carries this business, with the shop's
 * photo and a link to its CLF listing (or website). Places with only a name ("Local pop-ups")
 * are listed in a line under the cards. Nothing when no places are listed.
 */
export function WhereToFindUs({ businessName, stockists, hasStorefront }: { businessName: string; stockists: readonly Stockist[]; hasStorefront: boolean }) {
  if (stockists.length === 0) return null;
  const { cards, others } = splitStockists(stockists);
  // "Local pop-ups" reads as "at local pop-ups"; a proper name ("Midtown Art Walk") keeps its capitals.
  const otherNames = others.map((s) => (/[A-Z]/.test(s.name.slice(1)) ? s.name : s.name.charAt(0).toLowerCase() + s.name.slice(1)));
  const intro = cards.length > 0 ? `You can ${hasStorefront ? "also " : ""}find ${businessName} at these local shops:` : undefined;
  const footer = others.length > 0 ? `${cards.length > 0 ? "Also" : `You can ${hasStorefront ? "also " : ""}find ${businessName}`} at ${joinNames(otherNames)}.` : undefined;
  return <PlaceCards id={WHERE_TO_FIND_US_ID} title="Where to find us" intro={intro} cards={cards.map(stockistCard)} footer={footer} />;
}

/**
 * "Local brands you'll find here": on a shop's listing, one quiet line of links at the very
 * bottom of the page, so it never changes the page's layout (Tessa, Dec 2026: cards here
 * "mess up all the spacing"). Nothing for a shop that carries no listed brands.
 */
export function CarriedBrands({ brands }: { brands: readonly LinkedListing[] }) {
  if (brands.length === 0) return null;
  return (
    <section aria-label="Local brands you'll find here" className="bg-[#faf6e9] px-[16px] md:px-[64px] py-[24px] md:py-[32px] border-t border-[#dbe0d9]">
      <p className="font-body text-[14px] md:text-[18px] text-[rgba(66,57,38,0.8)] leading-[1.6]">
        <span className="font-display font-bold text-[#423926]">Local brands you&apos;ll find here: </span>
        {brands.map((brand, i) => (
          <span key={brand.slug}>
            {i > 0 && (i === brands.length - 1 ? " and " : ", ")}
            <Link href={`/businesses/${encodeURIComponent(brand.slug)}`} className="underline underline-offset-[3px] text-terracotta-ink hover:text-terracotta-hover transition-colors">
              {brand.name}
            </Link>
          </span>
        ))}
      </p>
    </section>
  );
}
