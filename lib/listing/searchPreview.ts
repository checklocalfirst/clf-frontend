/**
 * How a listing reads in search results: the page's title and description
 * (app/businesses/[slug]/page.tsx).
 */
import { cityState, isOnlineOnlyBusiness, type AddressParts } from "./address";

/** Google cuts a description off at roughly this many characters. */
const MAX_DESCRIPTION = 160;

/**
 * "The Nest in Reno, NV": people search by place, so the title says where. Just the name
 * for an online-only business, one with no city, or one whose name already has the city.
 */
export function searchTitle(business: AddressParts & { name: string }): string {
  const name = business.name.trim();
  const city = business.city?.trim();
  if (!city || isOnlineOnlyBusiness(business) || name.toLowerCase().includes(city.toLowerCase())) return name;
  return `${name} in ${cityState(business)}`;
}

/**
 * The start of the owner's description on one line, short enough to show in full. It ends
 * at a word, with "…" when something was left out.
 */
export function searchDescription(text: string): string {
  const line = text.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
  if (line.length <= MAX_DESCRIPTION) return line;
  const cut = line.slice(0, MAX_DESCRIPTION);
  const lastSpace = cut.lastIndexOf(" ");
  const words = cut.slice(0, lastSpace > 0 ? lastSpace : MAX_DESCRIPTION - 1);
  return `${words.replace(/[\s,;:.–—-]+$/, "")}…`;
}
