import { apiFetch, type Paginated } from "./api";
import { PUBLIC_READ, publicBusinessRead } from "./publicCache";
import { searchBehind } from "./search/searchTrail";
import type { LocationType } from "./listing/types";
import type { AnalyticsEventType } from "./business-dashboard";
import { isShopper, type ViewSource } from "./visitSource";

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
  // GET /businesses/me and /admin/* always return the real values. An online-only
  // business has no address, city, state or ZIP at all. Print them with
  // lib/listing/address.ts, never by joining the fields yourself.
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  address_label?: string | null;
  hide_address?: boolean;
  /** How customers find the business (lib/listing/types.ts); ["online"] alone is online-only. */
  location_types?: LocationType[];
  // Both optional: an owner can clear them, and the public API nulls them when hidden.
  phone: string | null;
  email: string | null;
  slug: string;
  status: BusinessStatus;
  business_tier: BusinessTier;
  is_featured: boolean;
  featured_since: string | null;
  in_carousel: boolean;
  pilot_business?: boolean;
  website_url: string | null;
  about_owner: string | null;
  /** More than one owner: the listing says "Meet the owners" (API 059). */
  multiple_owners?: boolean;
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
  // Card extras (API, PLAN §12): every public list (/businesses, /featured, /carousel,
  // /search) and GET /businesses/:slug include these, so pages need no request per card.
  // Older APIs leave them out; withCardExtras() then fetches them per business.
  /** The main photo, else the first approved one; null when there is none. */
  primary_photo?: CardPhoto | null;
  /** The business's categories, its primary category first. */
  categories?: Category[];
}

/**
 * A stored photo as cards and galleries show it. width/height and blur_data_url come
 * from the owner's browser at upload (migration 051); null for older photos.
 */
export interface CardPhoto {
  url: string;
  width: number | null;
  height: number | null;
  /** A tiny blurred JPEG as a data: URL, shown while the photo loads. */
  blur_data_url: string | null;
  /** Where a cropping frame centers the photo, 0-100 (API 056); null or absent = the middle. */
  focal_x?: number | null;
  focal_y?: number | null;
  /** How far the frame zooms in, 100-400 (API 057); null or absent = not zoomed. */
  focal_zoom?: number | null;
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
  primary_photo: CardPhoto | null;
  categories: Category[];
  categoryNames: string[];
  isNew: boolean;
}

export type PhotoType = "listing" | "owner" | "gallery" | "timeline" | "feature" | "logo";

export interface Photo {
  id: number;
  business_id: number;
  photo_url: string;
  photo_type: PhotoType;
  timeline_slot: 1 | 2 | 3 | null;
  display_order: number;
  approved: boolean;
  created_at: string;
  // Migration 051; null for older photos, absent from older APIs.
  width?: number | null;
  height?: number | null;
  blur_data_url?: string | null;
  // Migrations 056/057: where a cropping frame centers the photo, and its zoom; null = the middle, not zoomed.
  focal_x?: number | null;
  focal_y?: number | null;
  focal_zoom?: number | null;
}

/** A gallery Photo in the shape image components take. */
export function toCardPhoto(photo: Photo): CardPhoto {
  return {
    url: photo.photo_url,
    width: photo.width ?? null,
    height: photo.height ?? null,
    blur_data_url: photo.blur_data_url ?? null,
    focal_x: photo.focal_x ?? null,
    focal_y: photo.focal_y ?? null,
    focal_zoom: photo.focal_zoom ?? null,
  };
}

export function getBusinessPhotos(slug: string): Promise<Photo[]> {
  return apiFetch<Photo[]>(`/businesses/${encodeURIComponent(slug)}/photos`, publicBusinessRead(slug));
}

/** The main ("listing") photo, else the first in display order, never the logo: the rule the API uses too. */
export function choosePrimaryPhoto(photos: Photo[]): CardPhoto | null {
  const approved = photos.filter((p) => p.approved && p.photo_type !== "logo").sort((a, b) => a.display_order - b.display_order);
  const chosen = approved.find((p) => p.photo_type === "listing") ?? approved[0];
  return chosen ? toCardPhoto(chosen) : null;
}

/**
 * Fills in primary_photo and categories for an API that doesn't send them yet, with one
 * request each per business (the old, slow way). Businesses that already have them cost
 * nothing, so once the API is deployed this makes no requests at all.
 * TODO: remove the per-business fallback once every environment runs the new API.
 */
export async function withCardExtras<T extends Business>(
  businesses: T[]
): Promise<Array<T & { primary_photo: CardPhoto | null; categories: Category[] }>> {
  return Promise.all(
    businesses.map(async (b) => {
      const [primary_photo, categories] = await Promise.all([
        b.primary_photo !== undefined
          ? b.primary_photo
          : getBusinessPhotos(b.slug).then(choosePrimaryPhoto, () => null),
        b.categories ?? getBusinessCategories(b.slug).catch(() => [] as Category[]),
      ]);
      return { ...b, primary_photo, categories };
    })
  );
}

export function getBusinesses(): Promise<Business[]> {
  return apiFetch<Business[]>("/businesses", PUBLIC_READ);
}

export function getBusinessBySlug(slug: string): Promise<Business> {
  return apiFetch<Business>(`/businesses/${encodeURIComponent(slug)}`, publicBusinessRead(slug));
}

// Only one business can be featured at a time — null when none is set.
export function getFeaturedBusiness(): Promise<Business | null> {
  return apiFetch<Business | null>("/businesses/featured", PUBLIC_READ);
}

// Public, no auth, fire-and-forget — never throws, so a tracking failure can't
// break the page or delay whatever action (dialer, navigation) triggered it.
export async function trackBusinessEvent(
  slug: string,
  event_type: AnalyticsEventType,
  source?: ViewSource
): Promise<void> {
  if (!isShopper(slug)) return;
  await apiFetch<void>(`/businesses/${encodeURIComponent(slug)}/track`, {
    method: "POST",
    // The search that showed them this listing, if one did; left out of the JSON otherwise.
    body: JSON.stringify({ event_type, source, search_id: searchBehind(slug) }),
  }).catch(() => {});
}

export function getBusinessServices(slug: string): Promise<Service[]> {
  return apiFetch<Service[]>(`/businesses/${encodeURIComponent(slug)}/services`, publicBusinessRead(slug));
}

// PUBLIC_READ only affects server rendering; the admin category pages call this from the
// browser, where it's ignored, so they always see their own changes.
export function getCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/categories", PUBLIC_READ);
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

// Hidden-address businesses get a whole-number distance from the API — show it as sent
// rather than padding it to a fake "3.0".
export function formatMiles(miles: number): string {
  return `${Number.isInteger(miles) ? miles : miles.toFixed(1)} mi`;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function isNewBusiness(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() < THIRTY_DAYS_MS;
}

// Category badges are each business's own categories (business_categories), not ones
// inferred from its services — those can diverge, and business_categories is what
// /search's category filter matches against. GET /businesses includes them, along with
// each business's main photo, in one request (see withCardExtras for older APIs).
export async function getEnrichedBusinesses(): Promise<EnrichedBusiness[]> {
  const businesses = await withCardExtras(await getBusinesses());

  // Preserve GET /businesses's own ordering (premium-first) — don't re-sort by date here.
  return businesses.map((business) => ({
    ...business,
    categoryNames: business.categories.map((c) => c.name),
    isNew: isNewBusiness(business.created_at),
  }));
}
