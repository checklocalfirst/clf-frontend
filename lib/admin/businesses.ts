import { apiFetch, type Paginated } from "../api";
import type { Business, BusinessHours, BusinessStatus, BusinessTier, Category, Service, Photo } from "../directory";
import { readDeletedBusiness, type BusinessProfileInput, type DeletedBusiness } from "../business-dashboard";
import { isLocationType, type LocationType } from "../listing/types";
import { readAdminTextEdits, type AdminTextEdit } from "./textHistory";

/** How the admin list is ordered: newest first (the API's default) or A to Z by name. */
export type AdminBusinessSort = "newest" | "name";

/**
 * One page of every business, newest first or A to Z. `status` and `q` (any part of the
 * name) narrow it in the API, so the pages and totals match what is shown.
 */
export function listAdminBusinesses(
  token: string,
  params: { page?: number; limit?: number; status?: BusinessStatus; q?: string; sort?: AdminBusinessSort } = {}
): Promise<Paginated<Business>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.status) qs.set("status", params.status);
  const q = params.q?.trim();
  if (q) qs.set("q", q);
  if (params.sort && params.sort !== "newest") qs.set("sort", params.sort);
  const query = qs.toString();
  return apiFetch<Paginated<Business>>(`/admin/businesses${query ? `?${query}` : ""}`, { token });
}

export function getAdminBusiness(token: string, id: number): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}`, { token });
}

/** The owner's wave-2 settings (API migration 041), read defensively like readOwnerListing. */
export interface ListingSettings {
  show_phone: boolean;
  show_email: boolean;
  show_hours: boolean;
  location_types: LocationType[];
  primary_category_id: number | null;
  private_contact_name: string | null;
  private_contact_email: string | null;
}

// location_types comes from ListingSettings, read defensively (always at least one type).
export interface BusinessFull extends Omit<Business, "location_types">, ListingSettings {
  categories: Category[];
  services: Service[];
  photos: Photo[];
  /** The latest edits of each reviewed field (PLAN §11), newest first per field. */
  text_edits: AdminTextEdit[];
  /**
   * Last day (YYYY-MM-DD) of free Premium given by an admin. While it runs, the billing
   * sync keeps the business on Premium although Stripe bills Basic. Null: none.
   */
  premium_until?: string | null;
  /** The owner's choice from the reminder email: null = not chosen yet (= Keep Premium). */
  premium_choice?: "premium" | "basic" | null;
  /** When the owner confirmed they meet the conditions; null: not yet; missing: unknown. */
  conditions_confirmed_at?: string | null;
}

// The backend nests the business row under `business` alongside its related
// arrays, rather than merging it flat — unwrap that shape here so every
// consumer of getAdminBusinessFull can keep treating BusinessFull as flat.
interface AdminBusinessFullResponse {
  business: Business & Record<string, unknown>;
  categories: Category[];
  services: Service[];
  photos: Photo[];
  text_edits?: unknown;
}

function readSettings(row: Record<string, unknown>): ListingSettings {
  const types = Array.isArray(row.location_types) ? row.location_types.filter(isLocationType) : [];
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  return {
    // Only an explicit false hides something: that's the database default too.
    show_phone: row.show_phone !== false,
    show_email: row.show_email !== false,
    show_hours: row.show_hours !== false,
    location_types: types.length > 0 ? types : ["storefront"],
    primary_category_id: typeof row.primary_category_id === "number" ? row.primary_category_id : null,
    private_contact_name: text(row.private_contact_name),
    private_contact_email: text(row.private_contact_email),
  };
}

export async function getAdminBusinessFull(token: string, id: number): Promise<BusinessFull> {
  const { business, categories, services, photos, text_edits } = await apiFetch<AdminBusinessFullResponse>(
    `/admin/businesses/${id}/full`,
    { token }
  );
  return { ...business, ...readSettings(business), categories, services, photos, text_edits: readAdminTextEdits(text_edits) };
}

export const BUSINESS_STATUSES: readonly BusinessStatus[] = ["pending", "approved", "suspended", "rejected"];

/** How a status reads on the admin pages. */
export const STATUS_LABELS: Record<BusinessStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  suspended: "Suspended",
  rejected: "Rejected",
};

export interface StatusChangeConfirmation {
  title: string;
  body: string;
  confirmLabel: string;
}

/**
 * What to ask before changing a listing's status, or null when the change needs no
 * confirmation. Only leaving Approved does: it takes a live listing off the site at once.
 */
export function statusChangeConfirmation(
  name: string,
  from: BusinessStatus,
  to: BusinessStatus
): StatusChangeConfirmation | null {
  if (from !== "approved" || to === "approved") return null;
  return {
    title: `Set ${name} to ${STATUS_LABELS[to]}?`,
    body: `This takes the listing off the site. Shoppers won't find ${name} until it's approved again.`,
    confirmLabel: `Set to ${STATUS_LABELS[to]}`,
  };
}

export function updateBusinessStatus(
  token: string,
  id: number,
  status: BusinessStatus
): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}/status`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ status }),
  });
}

export interface AdminBusinessEditInput extends BusinessProfileInput {
  business_tier?: BusinessTier;
  is_comped?: boolean;
  /** YYYY-MM-DD, or null to clear. Left out on an upgrade, the API sets three months from today. */
  premium_until?: string | null;
  latitude?: number;
  longitude?: number;
  neighborhood?: string;
  // Optional — omit the key entirely when admin isn't touching hours rather than
  // sending null or a partial object, or the request is rejected. Still a full
  // seven-day object whenever it is sent.
  hours?: BusinessHours;
  show_phone?: boolean;
  show_email?: boolean;
  show_hours?: boolean;
  location_types?: LocationType[];
  /** Null clears it. */
  private_contact_name?: string | null;
  private_contact_email?: string | null;
}

export function updateBusinessFull(
  token: string,
  id: number,
  patch: AdminBusinessEditInput
): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(patch),
  });
}

export function setPilot(token: string, id: number, pilot_business: boolean): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}/pilot`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ pilot_business }),
  });
}

export function setFeatured(token: string, id: number, is_featured: boolean): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}/featured`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ is_featured }),
  });
}

export function setCarousel(token: string, id: number, in_carousel: boolean): Promise<Business> {
  return apiFetch<Business>(`/admin/businesses/${id}/carousel`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ in_carousel }),
  });
}

/** Replaces the categories; the primary one (shown on listing cards) must be one of them. */
export function updateAdminBusinessCategories(
  token: string,
  id: number,
  category_ids: number[],
  primary_category_id?: number
): Promise<Category[]> {
  return apiFetch<Category[]>(`/admin/businesses/${id}/categories`, {
    method: "PUT",
    token,
    body: JSON.stringify(primary_category_id === undefined ? { category_ids } : { category_ids, primary_category_id }),
  });
}

/** Deletes the business, and the owner's login unless they're an admin or own another business. */
export async function deleteAdminBusiness(token: string, id: number): Promise<DeletedBusiness> {
  return readDeletedBusiness(await apiFetch<unknown>(`/admin/businesses/${id}`, { method: "DELETE", token }));
}
