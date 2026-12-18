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

/** "Local brands you'll find here": on a shop's listing, the brands that list it as a place to find them. */
export function CarriedBrands({ brands }: { brands: readonly LinkedListing[] }) {
  if (brands.length === 0) return null;
  const cards = brands.map(
    (brand): PlaceCard => ({
      key: brand.slug,
      name: brand.name,
      subtitle: listingSubtitle(brand),
      photo: brand.primary_photo,
      href: `/businesses/${encodeURIComponent(brand.slug)}`,
      external: false,
    }),
  );
  return <PlaceCards title="Local brands you'll find here" cards={cards} />;
}
