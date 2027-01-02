/**
 * How a business's location reads on cards, lists and listing pages: one place for every
 * address the website prints.
 *
 * Any part can be missing: an online-only business has no street, city, state or ZIP at
 * all (signup allows that), an owner can hide the street, and older rows have gaps. So
 * these join only the parts that are there and return null (or "") when nothing is,
 * so the caller can leave the line out instead of printing "null, null".
 */
import { isOnlineOnly } from "./location";
import { isLocationType } from "./types";

export interface AddressParts {
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  neighborhood?: string | null;
  /** How customers find the business; ["online"] alone means online-only. */
  location_types?: readonly string[] | null;
}

function part(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** True when the business is online only (no address of any kind). */
export function isOnlineOnlyBusiness(b: Pick<AddressParts, "location_types">): boolean {
  return isOnlineOnly((b.location_types ?? []).filter(isLocationType));
}

/** The city as a sign would print it, when an owner typed it in all capitals: "SUN VALLEY" is "Sun Valley". */
export function cityName(value: string | null | undefined): string {
  const city = part(value);
  return city && city === city.toUpperCase() ? city.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : city;
}

/** The state, with a two-letter code in capitals ("Nv" is "NV"). */
export function stateName(value: string | null | undefined): string {
  const state = part(value);
  return state.length === 2 ? state.toUpperCase() : state;
}

/** "Reno, NV", "Reno" or "NV": only the parts there are. "" when neither is. */
export function cityState(b: AddressParts): string {
  return [cityName(b.city), stateName(b.state)].filter(Boolean).join(", ");
}

/**
 * The full street address for maps and the owner's own pages: "123 Main St, Reno, NV 89501".
 * Null when there's no street, or the business is online only. It doesn't check
 * `hide_address`: public pages do that (lib/listing/public.ts), and the public API already
 * leaves a hidden street out.
 */
export function streetAddress(b: AddressParts): string | null {
  const street = part(b.address);
  if (!street || isOnlineOnlyBusiness(b)) return null;
  const stateZip = [stateName(b.state), part(b.zip)].filter(Boolean).join(" ");
  return [street, cityName(b.city), stateZip].filter(Boolean).join(", ");
}

/**
 * Where the business is, without the street, for cards and headings:
 * "Reno, NV"; "Midtown · Reno, NV" with `withNeighborhood`; "Online" (or "Online · Reno, NV")
 * for an online-only business. Null when nothing is known, so the line can be left out.
 */
export function placeLine(b: AddressParts, { withNeighborhood = false } = {}): string | null {
  const area = cityState(b);
  if (isOnlineOnlyBusiness(b)) return area ? `Online · ${area}` : "Online";
  const line = [withNeighborhood ? part(b.neighborhood) : "", area].filter(Boolean).join(" · ");
  return line || null;
}

/**
 * The one location line on a business's card: its city ("Reno, NV") or "Online". The owner's
 * own address label ("At Plumas Commons") is for the listing page, and shows here only when
 * there's no city. One line for everyone, so cards side by side match (Tessa, Jan 2027).
 */
export function cardPlace(b: AddressParts & { address_label?: string | null }): string | null {
  return placeLine(b) ?? (part(b.address_label) || null);
}

/**
 * The owner's own address label for the listing page, or null when it only repeats the city or
 * the street that the page shows (or hides) already: "Reno" above "141 E Pueblo St, Reno, NV".
 */
export function ownLabel(b: AddressParts & { address_label?: string | null }): string | null {
  const label = part(b.address_label);
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const repeats = [part(b.city), cityState(b), part(b.address), streetAddress(b) ?? ""].map(plain).filter(Boolean);
  return label && !repeats.includes(plain(label)) ? label : null;
}

/** A Google Maps search for a street address (opens the app on phones). */
export function mapsSearchUrl(street: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(street)}`;
}
