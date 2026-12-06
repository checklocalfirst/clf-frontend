"use client";

/**
 * GET /admin/needs-attention (PLAN §10.2): incomplete listings, owners who never signed
 * in, listings ready for review, and how many photos are waiting. Also the admin nav's
 * count badges, which come from the same request.
 */
import { useEffect } from "react";
import { apiFetch } from "../api";
import { useApiResource } from "../useApiResource";

export interface IncompleteListing {
  business_id: number;
  name: string;
  slug: string;
  status: string;
  billing_status: string;
  /** Null when the business has no owner account (e.g. one the team added by hand). */
  owner: { user_id: string; first_name: string | null; last_name: string | null; email: string } | null;
  last_sign_in_at: string | null;
  /** 0–100, from the API's computeCompleteness. */
  percent: number;
  /** Completeness item keys (`basics`, `category`, …) or labels. */
  missing: string[];
  last_reminder_at: string | null;
}

export interface NeverSignedIn {
  user_id: string;
  business_id: number | null;
  business_name: string | null;
  email: string;
  created_at: string;
  last_link_sent_at: string | null;
}

export interface ReadyForReview {
  business_id: number;
  name: string;
  slug: string;
  listing_submitted_at: string;
}

export interface NeedsAttention {
  incomplete: IncompleteListing[];
  never_signed_in: NeverSignedIn[];
  ready_for_review: ReadyForReview[];
  photos_pending: number;
  /** Suggested edits to live listings' words (PLAN §11); missing from older APIs. */
  text_edits_pending?: number;
  /** Everything on the Reviews page: listings + photos + text edits (PLAN §14). */
  reviews_pending?: number;
}

/** The Reviews page total, worked out from the parts when the API doesn't send it. */
export function reviewsPending(data: NeedsAttention): number {
  return data.reviews_pending ?? data.ready_for_review.length + data.photos_pending + (data.text_edits_pending ?? 0);
}

export function getNeedsAttention(token: string): Promise<NeedsAttention> {
  return apiFetch<NeedsAttention>("/admin/needs-attention", { token });
}

// Labels for the completeness keys in PLAN §10.2, worded for the admin rather than for code.
const MISSING_ITEM_LABELS: Record<string, string> = {
  basics: "Description",
  category: "Category",
  contact: "Phone or email",
  location: "Address",
  hours: "Hours",
  links: "Website or social",
  keywords: "Keywords",
  owner_story: "Owner story",
  photos: "Photos",
  discount: "Member discount",
  timeline: "Timeline",
};

/** A readable name for a missing item. Unknown keys (or labels the API already wrote) pass through. */
export function missingItemLabel(item: string): string {
  return MISSING_ITEM_LABELS[item] ?? item;
}

/* ── Nav badges ───────────────────────────────────────────────────────── */

const COUNTS_CHANGED_EVENT = "clf:admin-counts-changed";

/**
 * Call after anything that changes the counts (reviewing photos, sending outreach), so
 * the admin nav badges refresh without polling.
 */
export function notifyAdminCountsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COUNTS_CHANGED_EVENT));
}

export interface AdminNavCounts {
  /** Incomplete listings + never signed in + ready for review. Null until loaded. */
  needsAttention: number | null;
  /** Everything waiting on the Reviews page. */
  reviewsPending: number | null;
}

/**
 * Counts for the admin nav. One request when the admin area opens, and again only when
 * notifyAdminCountsChanged() says something changed. If the request fails the badges are
 * simply left off: they're a convenience, and each page shows its own errors.
 */
export function useAdminNavCounts(): AdminNavCounts {
  const { data, refetch } = useApiResource(getNeedsAttention);

  useEffect(() => {
    window.addEventListener(COUNTS_CHANGED_EVENT, refetch);
    return () => window.removeEventListener(COUNTS_CHANGED_EVENT, refetch);
  }, [refetch]);

  if (!data) return { needsAttention: null, reviewsPending: null };
  return {
    needsAttention: data.incomplete.length + data.never_signed_in.length + data.ready_for_review.length,
    reviewsPending: reviewsPending(data),
  };
}
