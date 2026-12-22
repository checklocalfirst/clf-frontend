/**
 * The public listing page's data (PLAN §10.2 "Public reads"). The API already nulls phone,
 * email and hours when the owner hid them; `publicDetails` checks the `show_*` switches as
 * well, so a hidden detail stays hidden even against an older API.
 */
import { apiFetch, ApiError } from "@/lib/api";
import type { Business, BusinessHours, Photo } from "@/lib/directory";
import { publicBusinessRead } from "@/lib/publicCache";
import type { LinkedListing, Stockist } from "./stockists";
import { cityState, isOnlineOnlyBusiness, placeLine, streetAddress } from "./address";
import type { LocationType } from "./types";

export interface PublicListing extends Omit<Business, "phone" | "email" | "city" | "state" | "hours"> {
  phone: string | null;
  email: string | null;
  city: string | null;
  state: string | null;
  hours: BusinessHours | null;
  show_phone?: boolean;
  show_email?: boolean;
  show_hours?: boolean;
  location_types?: LocationType[];
  /** False until the team approves at least one photo. Older APIs leave it out. */
  has_approved_photos?: boolean;
  /** Approved photos in display order (PLAN §12). Older APIs leave it out: fetch them separately. */
  photos?: Photo[];
  /** Local shops that carry this business, in order (API 061). Older APIs leave it out. */
  stockists?: Stockist[];
  /** Public brands this shop carries, by name (API 061). Older APIs leave it out. */
  carried_brands?: LinkedListing[];
}

/** The approved listing, or null when there's no listing at that address (404 NOT_FOUND). */
export async function getPublicListing(slug: string): Promise<PublicListing | null> {
  try {
    return await apiFetch<PublicListing>(`/businesses/${encodeURIComponent(slug)}`, publicBusinessRead(slug));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export interface PublicDetails {
  /** 10 digits, or null when hidden or missing. */
  phone: string | null;
  email: string | null;
  hours: BusinessHours | null;
  onlineOnly: boolean;
  /** "123 Example St, Reno, NV 89501", or null when hidden, online-only or unknown. */
  streetAddress: string | null;
  /** Shown instead of a street address: "Midtown · Reno, NV", "Online · Reno, NV", "Online". */
  placeLine: string;
}

export function publicDetails(listing: PublicListing): PublicDetails {
  const onlineOnly = isOnlineOnlyBusiness(listing);
  const phoneDigits = listing.phone?.replace(/\D/g, "") ?? "";
  // A street with no city or state isn't enough to find the place, so it isn't shown.
  const street = !listing.hide_address && cityState(listing) ? streetAddress(listing) : null;

  return {
    phone: listing.show_phone !== false && phoneDigits.length === 10 ? phoneDigits : null,
    email: listing.show_email !== false && listing.email ? listing.email : null,
    hours: listing.show_hours !== false ? listing.hours : null,
    onlineOnly,
    streetAddress: street,
    placeLine: placeLine(listing, { withNeighborhood: true }) ?? "",
  };
}
