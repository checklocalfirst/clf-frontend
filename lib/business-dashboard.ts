import { apiFetch } from "./api";
import { publicBusinessRead } from "./publicCache";
import type { Business, BusinessHours, Category, OwnerBusiness, Photo, Service } from "./directory";

export interface BusinessProfileInput {
  name?: string;
  description?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  email?: string;
  website_url?: string;
  about_owner?: string;
  multiple_owners?: boolean;
  facebook_url?: string;
  instagram_url?: string;
  yelp_url?: string;
  // All tiers. "" or null clears the label.
  address_label?: string | null;
  hide_address?: boolean;
  // premium-only — a basic-tier business gets a 403 if these are present at all,
  // so omit the keys entirely rather than sending them as empty/undefined
  timeline_year_1?: string;
  timeline_year_2?: string;
  timeline_year_3?: string;
  timeline_description_1?: string;
  timeline_description_2?: string;
  timeline_description_3?: string;
}

export function getMyBusiness(token: string): Promise<OwnerBusiness> {
  return apiFetch<OwnerBusiness>("/businesses/me", { token });
}

export function updateMyBusiness(
  token: string,
  slug: string,
  patch: BusinessProfileInput
): Promise<Business> {
  return apiFetch<Business>(`/businesses/${encodeURIComponent(slug)}`, {
    method: "PUT",
    token,
    body: JSON.stringify(patch),
  });
}

// Full replace, not a patch — always send all seven day keys, every save, even
// when only one day actually changed. Available to basic and premium alike.
// Answers with the saved hours (not the business).
export function updateMyBusinessHours(
  token: string,
  slug: string,
  hours: BusinessHours
): Promise<BusinessHours> {
  return apiFetch<BusinessHours>(`/businesses/${encodeURIComponent(slug)}/hours`, {
    method: "PUT",
    token,
    body: JSON.stringify(hours),
  });
}

// Answers with a message only; read the categories back with getMyCategories.
export function updateMyCategories(
  token: string,
  slug: string,
  category_ids: number[]
): Promise<void> {
  return apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/categories`, {
    method: "PUT",
    token,
    body: JSON.stringify({ category_ids }),
  });
}

// The public read routes below (categories/photos/discounts/services) go through the
// anon-key client, which has an RLS policy restricting it to `status = 'approved'`
// businesses — so they fail for a business that's still `pending`, even where the
// route code has no explicit status filter (e.g. this used to 500 the Services tab
// with "Cannot coerce the result to a single JSON object"). The `/owner/...` routes
// below read through the service role instead, gated by ownership rather than RLS, so
// they work regardless of status. Use these (not the public ones) anywhere in the
// dashboard.

// Owner-scoped replacement for GET /businesses/:slug/categories.
export function getMyCategories(token: string, slug: string): Promise<Category[]> {
  return apiFetch<Category[]>(`/businesses/${encodeURIComponent(slug)}/owner/categories`, {
    token,
  });
}

// Owner-scoped replacement for GET /businesses/:slug/photos. Also, unlike the public
// route, not filtered to `approved = true` — includes photos still pending admin review.
export function getMyPhotos(token: string, slug: string): Promise<Photo[]> {
  return apiFetch<Photo[]>(`/businesses/${encodeURIComponent(slug)}/owner/photos`, {
    token,
  });
}

export interface ServiceInput {
  name: string;
  description?: string;
  category_id: number;
}

// Owner-scoped replacement for GET /businesses/:slug/services.
export function getMyServices(token: string, slug: string): Promise<Service[]> {
  return apiFetch<Service[]>(`/businesses/${encodeURIComponent(slug)}/owner/services`, {
    token,
  });
}

// Create and update answer with a message only (no row); read the list back with getMyServices.
export function createService(token: string, slug: string, input: ServiceInput): Promise<void> {
  return apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/services`, {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

/** Adds a list in one go; names already on the listing are skipped. */
export function createServices(token: string, slug: string, input: { names: string[]; category_id: number }): Promise<{ added: number }> {
  return apiFetch<{ added: number }>(`/businesses/${encodeURIComponent(slug)}/services/bulk`, {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function updateService(
  token: string,
  slug: string,
  id: number,
  input: ServiceInput
): Promise<void> {
  return apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/services/${id}`, {
    method: "PUT",
    token,
    body: JSON.stringify(input),
  });
}

export function deleteService(token: string, slug: string, id: number): Promise<void> {
  return apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/services/${id}`, {
    method: "DELETE",
    token,
  });
}

export interface Discount {
  id: number;
  business_id: number;
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  value: number;
  starts_at: string | null;
  expires_at: string | null;
  max_redemptions: number | null;
  times_redeemed: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

// Public discount cards omit `code` and only ever show active, in-window discounts.
export interface PublicDiscount {
  id: number;
  description: string;
  discount_type: "percent" | "fixed";
  value: number;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean;
}

export function getPublicDiscounts(slug: string): Promise<PublicDiscount[]> {
  return apiFetch<PublicDiscount[]>(`/businesses/${encodeURIComponent(slug)}/discounts`, publicBusinessRead(slug));
}

/** The same "active, in its dates" rule the public discounts route applies. */
export function isDiscountRunning(d: Pick<Discount, "active" | "starts_at" | "expires_at">, now: Date = new Date()): boolean {
  if (!d.active) return false;
  if (d.starts_at && new Date(d.starts_at) > now) return false;
  if (d.expires_at && new Date(d.expires_at) < now) return false;
  return true;
}

// Owner-scoped replacement for the public GET /businesses/:slug/discounts route — works
// while the business is still `pending`, includes the `code` column the public route
// strips, and returns every discount (not just active/in-window ones) so the dashboard
// can list and manage inactive/expired discounts too.
export function getMyDiscounts(token: string, slug: string): Promise<Discount[]> {
  return apiFetch<Discount[]>(`/businesses/${encodeURIComponent(slug)}/owner/discounts`, {
    token,
  });
}

// The "reveal code" button on a business's public page. Gated on the requesting
// user's own premium status (403 PREMIUM_REQUIRED otherwise). Idempotent — hitting
// it again after already redeeming just re-returns the same code.
export function redeemDiscount(
  token: string,
  slug: string,
  discountId: number
): Promise<{ code: string }> {
  return apiFetch<{ code: string }>(
    `/businesses/${encodeURIComponent(slug)}/discounts/${discountId}/redeem`,
    { method: "POST", token }
  );
}

export interface DiscountInput {
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  value: number;
  starts_at?: string;
  expires_at?: string;
  max_redemptions?: number;
  active?: boolean;
}

export function createDiscount(
  token: string,
  slug: string,
  input: DiscountInput
): Promise<Discount> {
  return apiFetch<Discount>(`/businesses/${encodeURIComponent(slug)}/discounts`, {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function updateDiscount(
  token: string,
  slug: string,
  id: number,
  input: Partial<DiscountInput>
): Promise<Discount> {
  return apiFetch<Discount>(`/businesses/${encodeURIComponent(slug)}/discounts/${id}`, {
    method: "PUT",
    token,
    body: JSON.stringify(input),
  });
}

export function deleteDiscount(token: string, slug: string, id: number): Promise<void> {
  return apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/discounts/${id}`, {
    method: "DELETE",
    token,
  });
}

export type AnalyticsEventType =
  | "call_click"
  | "email_click"
  | "page_view"
  | "address_click"
  | "website_click"
  | "discount_click"
  | "facebook_click"
  | "instagram_click"
  | "yelp_click";

/** Per day: clicks and views, plus how often our team put them on our own Instagram. */
export type AnalyticsSeries = Partial<Record<AnalyticsEventType | "our_story" | "our_post", Record<string, number>>>;

export function getBusinessAnalytics(
  token: string,
  slug: string,
  from?: string,
  to?: string
): Promise<AnalyticsSeries> {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const qs = params.toString();
  return apiFetch<AnalyticsSeries>(
    `/businesses/${encodeURIComponent(slug)}/analytics${qs ? `?${qs}` : ""}`,
    { token }
  );
}

// Upgrading and cancelling a plan (and undoing a cancel) are in lib/billing/membership.ts.

export interface DeletedBusiness {
  /** False when the login was kept: the owner is an admin, or owns another business. */
  account_deleted: boolean;
}

/** Reads a business delete's answer. An older API that doesn't say counts as "login deleted". */
export function readDeletedBusiness(data: unknown): DeletedBusiness {
  const said = typeof data === "object" && data !== null ? (data as Partial<DeletedBusiness>).account_deleted : undefined;
  return { account_deleted: said !== false };
}

/**
 * Deletes the business (its subscription is cancelled first) and the owner's login, unless
 * they're an admin or own another business: `account_deleted` says which.
 */
export async function deleteMyBusiness(token: string, slug: string): Promise<DeletedBusiness> {
  return readDeletedBusiness(await apiFetch<unknown>(`/businesses/${encodeURIComponent(slug)}`, { method: "DELETE", token }));
}

export interface Redemption {
  id: number;
  discount_id: number;
  user_id: string;
  redeemed_at: string;
  used: boolean;
  used_at: string | null;
  users: { first_name: string; last_name: string; email: string };
  // present on the aggregate route (getAllRedemptions) and the admin route, not the per-discount one
  discounts?: { code: string; description: string };
}

export function getDiscountRedemptions(
  token: string,
  slug: string,
  discountId: number
): Promise<Redemption[]> {
  return apiFetch<Redemption[]>(
    `/businesses/${encodeURIComponent(slug)}/discounts/${discountId}/redemptions`,
    { token }
  );
}

// Convenience aggregate — every redemption across all of this business's discounts.
// Preferred over per-discount fetches when building one unified redemptions table.
export function getAllRedemptions(token: string, slug: string): Promise<Redemption[]> {
  return apiFetch<Redemption[]>(`/businesses/${encodeURIComponent(slug)}/redemptions`, { token });
}

/** A redemption row as the API writes it: without the joined `users` / `discounts`. */
export type RedemptionRow = Omit<Redemption, "users" | "discounts">;

// Bookkeeping only — marks that the business saw the customer redeem in person.
// Does not affect the underlying one-redemption-per-user-per-discount rule.
// Answers with the updated row only, so merge it into the one already shown.
export function markRedemptionUsed(
  token: string,
  slug: string,
  discountId: number,
  redemptionId: number,
  used: boolean
): Promise<RedemptionRow> {
  return apiFetch<RedemptionRow>(
    `/businesses/${encodeURIComponent(slug)}/discounts/${discountId}/redemptions/${redemptionId}`,
    { method: "PATCH", token, body: JSON.stringify({ used }) }
  );
}

// Unlike marking used, this frees the customer to redeem the same discount again —
// it deletes the uniqueness-check record, not just a bookkeeping flag.
export function deleteRedemption(
  token: string,
  slug: string,
  discountId: number,
  redemptionId: number
): Promise<void> {
  return apiFetch<void>(
    `/businesses/${encodeURIComponent(slug)}/discounts/${discountId}/redemptions/${redemptionId}`,
    { method: "DELETE", token }
  );
}
