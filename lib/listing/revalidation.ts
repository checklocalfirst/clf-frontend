/**
 * Keeps public listing pages in step with the changes owners and admins make.
 *
 * Listing pages and the API reads behind them are cached for a minute (lib/publicCache.ts).
 * After a change that shows on a listing, apiFetch calls noteListingChanges, which asks the
 * website's own server (POST /api/revalidate, app/api/revalidate/route.ts) to rebuild that
 * page from fresh data. So "View public listing" and the "now on your listing" email show
 * the change straight away.
 *
 * It never delays or fails the change itself: it starts after the API's answer has been
 * read, runs in the background, and a failure is only logged (the page then catches up on
 * its usual schedule).
 */

/** Which listing: owners' requests name its slug, admins' the business id. */
export type ListingRef = { slug: string } | { businessId: number };

/** One successful write, as apiFetch made it. */
export interface ApiWrite {
  /** The API path, e.g. /businesses/my-shop/hours or /admin/businesses/12/status. */
  path: string;
  method: string;
  /** The request body as sent: JSON text for most writes, FormData for uploads. */
  body: unknown;
  /** The API's answer (its `data`). */
  data: unknown;
  /** The page the change was made on (location.pathname). */
  pagePath: string;
}

/** Repeats for the same listing within this many ms are sent once, at the end. */
export const REVALIDATE_COALESCE_MS = 1000;

/** The website's own route that rebuilds a listing page. */
export const REVALIDATE_ROUTE = "/api/revalidate";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Fixed paths under /businesses/ that aren't a listing's slug. */
const NOT_A_SLUG = new Set(["me", "featured", "carousel"]);

/** Visitor actions and owner bookkeeping under /businesses/:slug that leave the page as it was. */
const NOT_A_LISTING_CHANGE = new Set(["track", "redeem", "redemptions"]);

/** The admin areas whose writes change a listing. */
const ADMIN_LISTING_AREAS = new Set(["businesses", "photos", "services", "discounts", "reviews"]);

/**
 * Billing writes that can change what a listing shows: Premium sections appear with an
 * upgrade, and a recorded payment can put the listing live. Sync reads the plan and payment
 * from Stripe and stores them (after checkout, after an upgrade, when the billing page
 * opens). Checkout, the upgrade preview, cancel and keep leave the page as it is.
 */
function billingListingChange(segments: readonly string[], body: unknown): ListingRef[] {
  const [area, kind, first, action] = segments;
  // POST /stripe/business/:slug/upgrade
  if (area === "stripe" && kind === "business" && first && action === "upgrade" && segments.length === 4) {
    return [{ slug: decodeSegment(first) }];
  }
  // POST /billing/business/sync, body { business_slug }
  if (area === "billing" && kind === "business" && first === "sync" && segments.length === 3) {
    const slug = isRecord(body) ? body.business_slug : null;
    return typeof slug === "string" && slug ? [{ slug }] : [];
  }
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function businessId(value: unknown): number | null {
  const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** A JSON request body as data; anything else (FormData, no body) as null. */
function readJsonBody(body: unknown): unknown {
  if (typeof body !== "string") return null;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

/** The business ids in `list[].business_id`. */
function businessIdsIn(list: unknown): number[] {
  return Array.isArray(list) ? list.flatMap((item) => (isRecord(item) ? (businessId(item.business_id) ?? []) : [])) : [];
}

/**
 * Which business an admin write changed:
 * - /admin/businesses/:id/... names it;
 * - review decisions name their listings (`listings[].business_id`), and the answer has one
 *   `emails[]` entry per business reviewed, photos and wording included;
 * - a photo, offer or keyword's answer may carry its `business_id`;
 * - otherwise, a change made on a business's admin pages (/admin/businesses/:id/photos and
 *   so on) is that business's.
 */
function adminBusinessIds(segments: readonly string[], method: string, write: ApiWrite): number[] {
  const [, area, id, ...rest] = segments;
  if (area === "businesses") {
    const named = businessId(id);
    // Deleting the business itself: there's no listing left to rebuild.
    return named !== null && !(rest.length === 0 && method === "DELETE") ? [named] : [];
  }
  const body = readJsonBody(write.body);
  const data = isRecord(write.data) ? write.data : {};
  const named = new Set([
    ...businessIdsIn(isRecord(body) ? body.listings : null),
    ...businessIdsIn(data.emails),
    ...(businessId(data.business_id) !== null ? [businessId(data.business_id)!] : []),
  ]);
  if (named.size > 0) return [...named];
  const page = businessId(/^\/admin\/businesses\/(\d+)(?:\/|$)/.exec(write.pagePath)?.[1]);
  return page !== null ? [page] : [];
}

/** The listings a successful API write changed, if any. Pure: decides, doesn't send. */
export function listingsChangedBy(write: ApiWrite): ListingRef[] {
  const method = write.method.toUpperCase();
  if (READ_METHODS.has(method)) return [];
  const segments = write.path.split(/[?#]/, 1)[0].split("/").filter(Boolean);
  const [area, first, ...rest] = segments;

  if (area === "businesses" && first && !NOT_A_SLUG.has(first)) {
    // Deleting the listing, or a visitor's action on it: nothing to rebuild.
    if (rest.length === 0 && method === "DELETE") return [];
    if (rest.some((segment) => NOT_A_LISTING_CHANGE.has(segment))) return [];
    return [{ slug: decodeSegment(first) }];
  }
  if (area === "admin" && ADMIN_LISTING_AREAS.has(first)) {
    return adminBusinessIds(segments, method, write).map((id) => ({ businessId: id }));
  }
  return billingListingChange(segments, readJsonBody(write.body));
}

/** `{ slug }` or `{ businessId }` from a request to /api/revalidate, or null when it's neither. */
export function readListingRef(body: unknown): ListingRef | null {
  if (!isRecord(body)) return null;
  if (typeof body.slug === "string" && /^[^/?#\s]{1,200}$/.test(body.slug)) return { slug: body.slug };
  const id = typeof body.businessId === "number" ? businessId(body.businessId) : null;
  return id !== null ? { businessId: id } : null;
}

async function postRevalidation(ref: ListingRef, token: string): Promise<void> {
  try {
    const res = await fetch(REVALIDATE_ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(ref),
      // Finishes even if the person leaves the page right after their change.
      keepalive: true,
    });
    if (!res.ok) console.warn(`Listing page refresh refused (${res.status}); it updates on its usual schedule.`);
  } catch {
    console.warn("Listing page refresh failed; it updates on its usual schedule.");
  }
}

/** Open coalescing windows, by listing: whether another change came in, and its token. */
const pending = new Map<string, { again: boolean; token: string }>();

/**
 * Asks for one listing page to be rebuilt, at most once per REVALIDATE_COALESCE_MS: the
 * first change goes straight away (so a page opened right after it is fresh), and any
 * more within the window are sent once when it closes (autosave can save every second
 * or so while someone types).
 */
export function revalidateListing(ref: ListingRef, token: string): void {
  const key = "slug" in ref ? `slug:${ref.slug}` : `id:${ref.businessId}`;
  const open = pending.get(key);
  if (open) {
    open.again = true;
    open.token = token; // the newest, in case the session was renewed meanwhile
    return;
  }
  const state = { again: false, token };
  pending.set(key, state);
  void postRevalidation(ref, token);
  setTimeout(() => {
    pending.delete(key);
    if (state.again) revalidateListing(ref, state.token);
  }, REVALIDATE_COALESCE_MS);
}

/**
 * Called by apiFetch after every successful request. In the browser, with a signed-in
 * token, rebuilds the listing pages the write changed (listingsChangedBy). Never throws.
 */
export function noteListingChanges(path: string, init: RequestInit, data: unknown, token: string | undefined): void {
  if (typeof window === "undefined" || !token) return;
  try {
    const write = { path, method: init.method ?? "GET", body: init.body, data, pagePath: window.location.pathname };
    for (const ref of listingsChangedBy(write)) revalidateListing(ref, token);
  } catch {
    console.warn("Listing page refresh skipped.");
  }
}
