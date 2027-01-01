/**
 * Where a brand is sold (API 061): the local shops that carry a business with no storefront
 * of its own, and, on a shop's listing, the brands it carries. The public listing read
 * includes both; older APIs leave them out, and then neither section shows.
 */
import type { CardPhoto } from "@/lib/directory";
import { cityName } from "./address";

/** A public CLF listing shown as a small card. */
export interface LinkedListing {
  slug: string;
  name: string;
  city: string | null;
  /** Its primary category's name. */
  category: string | null;
  primary_photo: CardPhoto | null;
}

/** One place on a brand's listing. `listing` is set only while the shop's own listing is public. */
export interface Stockist {
  name: string;
  note: string | null;
  /** The place's website, for places not (yet) on CLF. */
  url: string | null;
  listing: LinkedListing | null;
}

/**
 * Where a place's name links to: its CLF listing, else nowhere. Places that aren't on CLF
 * are named without a link, so the page never sends shoppers off to other websites (Tessa,
 * Dec 31 2026). Their website is still stored, for when they join.
 */
export function stockistHref(stockist: Stockist): { href: string } | null {
  if (stockist.listing) return { href: `/businesses/${encodeURIComponent(stockist.listing.slug)}` };
  return null;
}

/** Shops on CLF first, then everywhere else, each group in the owner's order (Tessa, Dec 31 2026). */
export function clfFirst<T extends Pick<Stockist, "listing">>(stockists: readonly T[]): T[] {
  return [...stockists.filter((s) => s.listing), ...stockists.filter((s) => !s.listing)];
}

/**
 * The cards section shows the shops people can look up (a CLF listing or a website); places
 * with only a name, like "Local pop-ups", are listed in a line under the cards instead.
 */
export function splitStockists(stockists: readonly Stockist[]): { cards: Stockist[]; others: Stockist[] } {
  return {
    cards: stockists.filter((s) => stockistHref(s) !== null),
    others: stockists.filter((s) => stockistHref(s) === null),
  };
}

/** "Gift shop · Reno": what a card says under the name. */
export function listingSubtitle(listing: Pick<LinkedListing, "category" | "city">): string {
  return [listing.category, cityName(listing.city)].filter(Boolean).join(" · ");
}

/** "a", "a and b", "a, b and c". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
