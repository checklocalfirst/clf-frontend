import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api";
import { readListingRef } from "@/lib/listing/revalidation";
import { looksLikeLiveSession, revalidateListingPage, slugCallerMayRevalidate } from "@/lib/server/listingRevalidation";

function refuse(status: number, code: string, error: string): Response {
  return NextResponse.json({ success: false, error, code }, { status });
}

const SIGN_IN = "Sign in to refresh a listing.";

/**
 * POST /api/revalidate with `Authorization: Bearer <session token>` and body `{ slug }` or
 * `{ businessId }`: rebuilds that public listing page from fresh data, for its owner or an
 * admin. The browser calls it after a change (lib/listing/revalidation.ts); the checks are
 * in lib/server/listingRevalidation.ts. 401 without a valid session, 403 for anyone else's
 * listing, 400 for a body that names no listing; nothing is rebuilt then.
 */
export async function POST(request: Request): Promise<Response> {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || !looksLikeLiveSession(token)) return refuse(401, "UNAUTHENTICATED", SIGN_IN);

  const ref = readListingRef(await request.json().catch(() => null));
  if (!ref) return refuse(400, "VALIDATION_FAILED", "Say which listing: { slug } or { businessId }.");

  let slug: string | null;
  try {
    slug = await slugCallerMayRevalidate(token, ref);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return refuse(401, "UNAUTHENTICATED", SIGN_IN);
    return refuse(502, "UPSTREAM_FAILED", "Couldn't check the listing, so it wasn't refreshed.");
  }
  if (!slug) return refuse(403, "FORBIDDEN", "Only the listing's owner or an admin can refresh it.");

  revalidateListingPage(slug);
  return NextResponse.json({ success: true, data: { revalidated: `/businesses/${slug}` } });
}
