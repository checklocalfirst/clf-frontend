/**
 * Owner-side listing API (PLAN §10.2). Hours, keywords (the API still calls them
 * "services"), discounts and photos keep their existing wrappers in
 * lib/business-dashboard.ts; this module adds the wave-2 calls.
 */
import { apiFetch } from "@/lib/api";
import { CONDITIONS_VERSION } from "@/lib/conditions";
import { readOwnerListing, type Completeness, type LocationType, type OwnerListing } from "./types";

export async function getOwnerListing(token: string): Promise<OwnerListing> {
  return readOwnerListing(await apiFetch<unknown>("/businesses/me", { token }));
}

/**
 * Body of the partial PUT /businesses/:slug: only the keys sent change, and null clears an
 * optional field. Timeline fields are Premium-only (403 `PREMIUM_REQUIRED` otherwise), so
 * leave them out entirely for Basic listings.
 */
export interface ListingPatch {
  name?: string;
  description?: string | null;
  about_owner?: string | null;
  multiple_owners?: boolean;
  location_types?: LocationType[];
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  hide_address?: boolean;
  address_label?: string | null;
  phone?: string | null;
  /** businesses.email is NOT NULL: it can be changed, not cleared. */
  email?: string;
  show_phone?: boolean;
  show_email?: boolean;
  show_hours?: boolean;
  private_contact_name?: string | null;
  private_contact_email?: string | null;
  website_url?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  yelp_url?: string | null;
  timeline_year_1?: number | null;
  timeline_description_1?: string | null;
  timeline_year_2?: number | null;
  timeline_description_2?: string | null;
  timeline_year_3?: number | null;
  timeline_description_3?: string | null;
}

/** `keepalive` lets the request finish when the page is closing (autosave on leaving). */
export function updateListing(
  token: string,
  slug: string,
  patch: ListingPatch,
  { keepalive = false }: { keepalive?: boolean } = {}
): Promise<unknown> {
  return apiFetch<unknown>(`/businesses/${encodeURIComponent(slug)}`, {
    method: "PUT",
    token,
    body: JSON.stringify(patch),
    keepalive,
  });
}

/** 1–3 categories; the primary one shows on the listing card and must be one of them. */
export function updateListingCategories(
  token: string,
  slug: string,
  body: { category_ids: number[]; primary_category_id: number }
): Promise<unknown> {
  return apiFetch<unknown>(`/businesses/${encodeURIComponent(slug)}/categories`, {
    method: "PUT",
    token,
    body: JSON.stringify(body),
  });
}

export interface SubmitResult {
  listing_submitted_at: string;
  completeness: Completeness;
}

/** Puts the listing on the team's review list. 400 `LISTING_INCOMPLETE` names what's missing. */
export function submitListing(token: string, slug: string): Promise<SubmitResult> {
  return apiFetch<SubmitResult>(`/businesses/${encodeURIComponent(slug)}/submit`, {
    method: "POST",
    token,
  });
}

/** Saves that the owner read the conditions and their business meets them (lib/conditions.ts). */
export function confirmConditions(token: string, slug: string): Promise<{ conditions_confirmed_at: string }> {
  return apiFetch<{ conditions_confirmed_at: string }>(`/businesses/${encodeURIComponent(slug)}/conditions`, {
    method: "POST",
    token,
    body: JSON.stringify({ version: CONDITIONS_VERSION }),
  });
}
