import { apiFetch, type Paginated } from "./api";
import type { AnalyticsEventType } from "./business-dashboard";

export type BusinessStatus = "pending" | "approved" | "suspended" | "rejected";
export type BusinessTier = "basic" | "premium";

export type DayKey =
  | "sunday"
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

// `open`/`close` are 24-hour "HH:MM" strings in the business's own local time — no
// timezone math, display as-is. Omitted whenever `closed` is true. Overnight ranges
// (e.g. 18:00-02:00) aren't supported by the backend.
export interface BusinessHoursDay {
  closed: boolean;
  open?: string;
  close?: string;
}

export type BusinessHours = Record<DayKey, BusinessHoursDay>;

// Public shape — the public routes (/businesses, /search, /favorites, …) strip owner and
// billing fields. Use OwnerBusiness for GET /businesses/me.
export interface Business {
  id: number;
  name: string;
  description: string | null;
  // Public routes null address/zip (and latitude/longitude) when hide_address is on;
  // GET /businesses/me and /admin/* always return the real values.
  address: string | null;
  city: string;
  state: string;
  zip: string | null;
  address_label?: string | null;
  hide_address?: boolean;
  phone: string;
  email: string;
  slug: string;
  status: BusinessStatus;
  business_tier: BusinessTier;
  is_featured: boolean;
  featured_since: string | null;
  in_carousel: boolean;
  pilot_business?: boolean;
  website_url: string | null;
  about_owner: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  yelp_url: string | null;
  // premium-only fields — present on the row regardless of tier, but the backend
  // rejects writes to them from a basic-tier business (doc §5)
  timeline_year_1: string | null;
  timeline_year_2: string | null;
  timeline_year_3: string | null;
  timeline_description_1: string | null;
  timeline_description_2: string | null;
  timeline_description_3: string | null;
  latitude?: number | null;
  longitude?: number | null;
  neighborhood?: string | null;
  created_at: string;
  updated_at: string;
  // null means hours haven't been set yet — never treat that as "closed every day."
  hours: BusinessHours | null;
  // Only present on GET /businesses/:slug (single approved business by slug)
  users?: { first_name: string } | null;
  // Public reads from the wave-2 API (PLAN §10.2). Older responses leave them out. They
  // choose the photo placeholder's wording (components/listing/ListingPhotoPlaceholder).
  has_approved_photos?: boolean;
  has_photos_in_review?: boolean;
}

// Only GET /businesses/me (and /admin/*) still return these.
export interface OwnerBusiness extends Business {
  owner_user_id: string;
  is_comped: boolean;
}

export interface Service {
  id: number;
  business_id: number;
  category_id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceWithBusiness extends Service {
  businesses: { name: string; slug: string };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
}

export interface SearchResult {
  business: Business;
  bestMatch: Service;
  matchingServices: Service[];
  matchCount: number;
  // Only present when a lat/lng/radius_miles location filter was active on the request.
  distance_miles?: number;
  // Only on text searches. Results arrive sorted with every "all_words" match first.
  match_quality?: "all_words" | "partial";
}

// Sent only when a search with input returned no results.
export interface SearchFallback {
  did_you_mean: string | null;
  businesses: SearchResult[];
}

export interface SearchResponse extends Paginated<SearchResult> {
  fallback?: SearchFallback;
  // Text searches only: the auto-corrected wording the results also matched, or null
  // when the search ran exactly as typed.
  corrected_query?: string | null;
}

export interface EnrichedBusiness extends Business {
  categoryNames: string[];
  isNew: boolean;
}

export type PhotoType = "listing" | "owner" | "gallery" | "timeline";

export interface Photo {
  id: number;
  business_id: number;
  photo_url: string;
  photo_type: PhotoType;
  timeline_slot: 1 | 2 | 3 | null;
  display_order: number;
  approved: boolean;
  created_at: string;
}

export function getBusinessPhotos(slug: string): Promise<Photo[]> {
  return apiFetch<Photo[]>(`/businesses/${encodeURIComponent(slug)}/photos`);
}

// Best-effort thumbnail for cards/listings — falls back to undefined so callers can
// show a placeholder background instead of breaking when a business has no photos yet.
export async function getListingPhotoUrl(slug: string): Promise<string | undefined> {
  const photos = await getBusinessPhotos(slug).catch(() => [] as Photo[]);
  const approved = photos
    .filter((p) => p.approved)
    .sort((a, b) => a.display_order - b.display_order);
  const listing = approved.find((p) => p.photo_type === "listing") ?? approved[0];
  return listing?.photo_url;
}

export function getBusinesses(): Promise<Business[]> {
  return apiFetch<Business[]>("/businesses");
}

export function getBusinessBySlug(slug: string): Promise<Business> {
  return apiFetch<Business>(`/businesses/${encodeURIComponent(slug)}`);
}

// Only one business can be featured at a time — null when none is set.
export function getFeaturedBusiness(): Promise<Business | null> {
  return apiFetch<Business | null>("/businesses/featured");
}

// Public, no auth, fire-and-forget — never throws, so a tracking failure can't
// break the page or delay whatever action (dialer, navigation) triggered it.
export async function trackBusinessEvent(
  slug: string,
  event_type: AnalyticsEventType
): Promise<void> {
  await apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/track`, {
    method: "POST",
    body: JSON.stringify({ event_type }),
  }).catch(() => {});
}

export function getBusinessServices(slug: string): Promise<Service[]> {
  return apiFetch<Service[]>(`/businesses/${encodeURIComponent(slug)}/services`);
}

export function getCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/categories");
}

export function getBusinessCategories(slug: string): Promise<Category[]> {
  return apiFetch<Category[]>(`/businesses/${encodeURIComponent(slug)}/categories`);
}

export function getAllServices(): Promise<ServiceWithBusiness[]> {
  return apiFetch<ServiceWithBusiness[]>("/services");
}

export function searchBusinesses(
  q?: string,
  category?: string,
  page?: number,
  location?: { lat: number; lng: number; radiusMiles: number }
): Promise<SearchResponse> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (page) params.set("page", String(page));
  if (location) {
    params.set("lat", String(location.lat));
    params.set("lng", String(location.lng));
    params.set("radius_miles", String(location.radiusMiles));
  }
  return apiFetch<SearchResponse>(`/search?${params.toString()}`);
}

// "City, ST", prefixed with the neighborhood when there is one — what shoppers see in
// place of a street address when it's hidden.
export function cityLine(b: Pick<Business, "city" | "state" | "neighborhood">): string {
  const city = `${b.city}, ${b.state}`;
  return b.neighborhood ? `${b.neighborhood} · ${city}` : city;
}

// Full street address, or null when the owner hid it (the public API nulls the street).
export function fullStreetAddress(b: Pick<Business, "address" | "city" | "state" | "zip">): string | null {
  if (!b.address) return null;
  return `${b.address}, ${b.city}, ${b.state}${b.zip ? ` ${b.zip}` : ""}`;
}

// Hidden-address businesses get a whole-number distance from the API — show it as sent
// rather than padding it to a fake "3.0".
export function formatMiles(miles: number): string {
  return `${Number.isInteger(miles) ? miles : miles.toFixed(1)} mi`;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function isNewBusiness(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() < THIRTY_DAYS_MS;
}

// Pulls each business's own category badges (GET /businesses/:slug/categories) rather
// than inferring categories from its services — those can diverge, and business_categories
// is what /search's category filter actually matches against, so it's the source of truth.
export async function getEnrichedBusinesses(): Promise<EnrichedBusiness[]> {
  const businesses = await getBusinesses();
  const categoryLists = await Promise.all(
    businesses.map((b) => getBusinessCategories(b.slug).catch(() => [] as Category[]))
  );

  // Preserve GET /businesses's own ordering (premium-first) — don't re-sort by date here.
  return businesses.map((business, i) => ({
    ...business,
    categoryNames: categoryLists[i].map((c) => c.name),
    isNew: isNewBusiness(business.created_at),
  }));
}
