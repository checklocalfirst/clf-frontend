import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import type { ListingRef } from "@/lib/listing/revalidation";
import { businessCacheTag } from "@/lib/publicCache";

/**
 * The server half of on-demand revalidation (POST /api/revalidate): who may rebuild which
 * listing page, and the rebuild itself. The browser half, which decides when to ask, is
 * lib/listing/revalidation.ts.
 */

interface BusinessRef {
  id?: number;
  slug?: string;
}

/**
 * A cheap first filter before asking the API: a session token is a JWT whose `exp` is
 * still ahead. It doesn't check who the token belongs to (the API does, with the
 * signature); it turns away garbage and expired tokens without a request to the API.
 */
export function looksLikeLiveSession(token: string, now = Date.now()): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const exp = typeof payload === "object" && payload !== null ? (payload as { exp?: unknown }).exp : undefined;
    return typeof exp === "number" && exp * 1000 > now;
  } catch {
    return false;
  }
}

/** Fresh answers only: these decide who may do what. */
function ask<T>(path: string, token: string): Promise<T> {
  return apiFetch<T>(path, { token, cache: "no-store" });
}

/** A 403 or 404 means "not this caller's"; a 401 (no valid session) and other failures go up. */
async function unlessRefused<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) return null;
    throw err;
  }
}

/**
 * The slug of the listing this caller may rebuild, or null when they may not. Checked
 * with the caller's own token against the API; nothing in the request is trusted:
 * - an owner may rebuild their own listing (GET /businesses/me);
 * - an admin may rebuild any: by id through GET /admin/businesses/:id (admins only, and
 *   it gives the slug), by slug when GET /users/me says they're an admin.
 * Throws the API's ApiError when the token isn't a valid session (401) or the API fails.
 */
export async function slugCallerMayRevalidate(token: string, ref: ListingRef): Promise<string | null> {
  if ("businessId" in ref) {
    const business = await unlessRefused(ask<BusinessRef>(`/admin/businesses/${ref.businessId}`, token));
    if (business?.slug) return business.slug;
    const own = await unlessRefused(ask<BusinessRef>("/businesses/me", token));
    return own?.id === ref.businessId && own.slug ? own.slug : null;
  }

  const own = await unlessRefused(ask<BusinessRef>("/businesses/me", token));
  if (own?.slug === ref.slug) return ref.slug;
  const me = await ask<{ account_type?: string }>("/users/me", token);
  return me.account_type === "admin" ? ref.slug : null;
}

/**
 * Rebuilds /businesses/<slug> on its next visit, from fresh API reads: the page, and
 * every cached public read about the business (tagged by publicBusinessRead), expire now
 * instead of being served once more while they refresh.
 */
export function revalidateListingPage(slug: string): void {
  revalidatePath(`/businesses/${slug}`);
  revalidateTag(businessCacheTag(slug), { expire: 0 });
}
