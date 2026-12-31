/**
 * The admin Reviews page (PLAN §14): everything waiting on our team, one card per
 * business. GET /admin/reviews returns complete lists (no paging) and the counts for the
 * filter chips; POST /admin/reviews saves a whole batch, and the API sends each person one
 * email about everything decided for them.
 */
import { ApiError, apiFetch } from "../api";
import { readCompleteness, type Completeness } from "../listing/types";
import { isReviewedField, type ReviewedField } from "../listing/textReview";
import { isTimelineSlot, PLACEMENT_LABELS, type PhotoPlacement } from "../photos/model";
import { readReviewOutcome, type QueuedPhoto, type ReviewDecision, type ReviewEmail, type ReviewResult } from "./photos";

export const REVIEW_TYPES = ["all", "listings", "photos", "text"] as const;
export type ReviewType = (typeof REVIEW_TYPES)[number];

export function isReviewType(value: unknown): value is ReviewType {
  return typeof value === "string" && (REVIEW_TYPES as readonly string[]).includes(value);
}

export const REVIEW_TYPE_LABELS: Readonly<Record<ReviewType, string>> = {
  all: "All",
  listings: "New listings",
  photos: "Photos",
  text: "Suggested edits",
};

/** Admin names for the reviewed fields (the owner sees the wizard's step titles). */
export const ADMIN_FIELD_LABELS: Readonly<Record<ReviewedField, string>> = {
  name: "Business name",
  description: "About the business",
  about_owner: "Meet the owner",
  timeline_description_1: "Timeline milestone 1",
  timeline_description_2: "Timeline milestone 2",
  timeline_description_3: "Timeline milestone 3",
};

export interface ReviewBusiness {
  id: number;
  name: string;
  slug: string;
  status: string;
}

/** A listing the owner submitted, waiting for approval. */
export interface WaitingListing {
  submitted_at: string;
  billing_status: string;
  completeness: Completeness | null;
  /**
   * A fingerprint of the listing's words as this page loaded them. Approving sends it back,
   * and the API refuses (LISTING_CHANGED) if the owner changed the words since, because
   * approval publishes them. Empty if the API didn't send one (nothing is then checked).
   */
  text_version: string;
  /** What the approval email says, to check and add to. Empty if the API didn't send it. */
  approval_message: string;
}

/** An owner's suggested change to a live listing's words. */
export interface SuggestedEdit {
  id: number;
  field: ReviewedField;
  kind: "new" | "change";
  /** What the listing shows now; null when the field is empty. */
  live_value: string | null;
  /** The owner's own words. */
  owner_value: string;
  submitted_at: string;
  /** Set when an admin changed the live text after the owner suggested this. */
  admin_changed_live_at: string | null;
}

export interface ReviewCard {
  business: ReviewBusiness;
  listing: WaitingListing | null;
  photos: QueuedPhoto[];
  text_edits: SuggestedEdit[];
  /** When the oldest item on the card started waiting. */
  waiting_since: string;
}

export type ReviewCounts = Record<ReviewType, number>;

export interface ReviewQueue {
  cards: ReviewCard[];
  counts: ReviewCounts;
  /** Whether "Rewrite with Claude" is set up on the API. */
  can_rewrite: boolean;
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

function readBusiness(value: unknown): ReviewBusiness | null {
  if (!isRecord(value) || typeof value.id !== "number") return null;
  return { id: value.id, name: str(value.name) ?? `Business #${value.id}`, slug: str(value.slug) ?? "", status: str(value.status) ?? "" };
}

const isPlacement = (value: unknown): value is PhotoPlacement => typeof value === "string" && Object.hasOwn(PLACEMENT_LABELS, value);

/**
 * One waiting photo, with the spot its owner asked for (`placement`, `timeline_slot`) and
 * its business's tier, so PhotoReviewCard can pre-select that spot and offer milestones
 * for Premium (PLAN §13), and the full-size link (API 051).
 */
function readPhoto(value: unknown, business: ReviewBusiness): QueuedPhoto | null {
  if (!isRecord(value) || typeof value.id !== "number") return null;
  const owner = readBusiness(value.business) ?? business;
  const tier = isRecord(value.business) ? str(value.business.business_tier) : null;
  return {
    id: value.id,
    business: { id: owner.id, name: owner.name, slug: owner.slug, ...(tier ? { business_tier: tier } : {}) },
    preview_url: str(value.preview_url),
    full_url: str(value.full_url),
    caption: str(value.caption),
    uploaded_at: str(value.uploaded_at) ?? "",
    placement: isPlacement(value.placement) ? value.placement : null,
    timeline_slot: isTimelineSlot(value.timeline_slot) ? value.timeline_slot : null,
  };
}

function readEdit(value: unknown): SuggestedEdit | null {
  if (!isRecord(value) || typeof value.id !== "number" || !isReviewedField(value.field)) return null;
  return {
    id: value.id,
    field: value.field,
    kind: value.kind === "new" ? "new" : "change",
    live_value: str(value.live_value),
    owner_value: str(value.owner_value) ?? "",
    submitted_at: str(value.submitted_at) ?? "",
    admin_changed_live_at: str(value.admin_changed_live_at),
  };
}

const present = <T,>(value: T | null): value is T => value !== null;

/** Reads GET /admin/reviews's `data`. Cards without a business are dropped. */
export function readReviewQueue(data: unknown): ReviewQueue {
  const root = isRecord(data) ? data : {};
  const cards: ReviewCard[] = (Array.isArray(root.cards) ? root.cards : []).filter(isRecord).flatMap((card) => {
    const business = readBusiness(card.business);
    if (!business) return [];
    const listing = isRecord(card.listing)
      ? {
          submitted_at: str(card.listing.submitted_at) ?? "",
          billing_status: str(card.listing.billing_status) ?? "",
          completeness: readCompleteness(card.listing.completeness),
          text_version: str(card.listing.text_version) ?? "",
          approval_message: str(card.listing.approval_message) ?? "",
        }
      : null;
    return [
      {
        business,
        listing,
        photos: (Array.isArray(card.photos) ? card.photos : []).map((photo) => readPhoto(photo, business)).filter(present),
        text_edits: (Array.isArray(card.text_edits) ? card.text_edits : []).map(readEdit).filter(present),
        waiting_since: str(card.waiting_since) ?? "",
      },
    ];
  });
  const counts = isRecord(root.counts) ? root.counts : {};
  return {
    cards,
    counts: { all: num(counts.all), listings: num(counts.listings), photos: num(counts.photos), text: num(counts.text) },
    can_rewrite: root.can_rewrite === true,
  };
}

/** Everything waiting, oldest first. The filter chips filter these on the page. */
export async function getReviewQueue(token: string): Promise<ReviewQueue> {
  return readReviewQueue(await apiFetch<unknown>("/admin/reviews", { token }));
}

/** The cards with something of one kind, showing only that kind. */
export function cardsOfType(cards: readonly ReviewCard[], type: ReviewType): ReviewCard[] {
  if (type === "all") return [...cards];
  return cards.flatMap((card) => {
    const only: ReviewCard = {
      ...card,
      listing: type === "listings" ? card.listing : null,
      photos: type === "photos" ? card.photos : [],
      text_edits: type === "text" ? card.text_edits : [],
    };
    return only.listing || only.photos.length > 0 || only.text_edits.length > 0 ? [only] : [];
  });
}

/* ── Decisions ─────────────────────────────────────────────────────────── */

/** `text_version` is the one the admin decided on (see WaitingListing). */
export type ListingDecision =
  | { business_id: number; decision: "approve"; text_version?: string; message?: string }
  | { business_id: number; decision: "needs_changes"; note: string };

/**
 * `submitted_at` is the time on the page: if the owner changed the text since, the API
 * refuses the decision instead of publishing words the reviewer never saw.
 */
export type TextDecision =
  | { id: number; action: "publish"; value: string; submitted_at: string }
  | { id: number; action: "dismiss"; note: string; submitted_at: string };

export interface ReviewBatch {
  listings: ListingDecision[];
  photos: ReviewDecision[];
  text_edits: TextDecision[];
}

export interface ItemResult<K> {
  key: K;
  ok: boolean;
  /** Why it wasn't saved, for the admin. */
  error: string | null;
  /** The API's reason code when it wasn't saved, e.g. LISTING_CHANGED. */
  code: string | null;
}

/**
 * Reason codes meaning the item changed somewhere else after this page loaded: the owner
 * edited it, or another tab or admin decided it. The same decision can't succeed again;
 * the page offers to reload the queue instead.
 */
const CHANGED_ELSEWHERE = new Set(["LISTING_CHANGED", "TEXT_EDIT_CHANGED", "TEXT_EDIT_CLOSED", "PHOTO_ALREADY_REVIEWED", "CONFLICT", "NOT_FOUND"]);

export function changedElsewhere(code: string | null | undefined): boolean {
  return typeof code === "string" && CHANGED_ELSEWHERE.has(code);
}

export interface ReviewBatchOutcome {
  listings: ItemResult<number>[];
  photos: ReviewResult[];
  text_edits: ItemResult<number>[];
  emails: ReviewEmail[];
}

function readItemResults(value: unknown, idKey: string): ItemResult<number>[] {
  return (Array.isArray(value) ? value : []).filter(isRecord).flatMap((result) => {
    const key = result[idKey];
    if (typeof key !== "number") return [];
    const ok = result.ok === true;
    return [{ key, ok, error: ok ? null : (str(result.error) ?? "This decision wasn't saved. Try again."), code: ok ? null : str(result.code) }];
  });
}

/** Reads POST /admin/reviews's `data`. */
export function readReviewBatchOutcome(data: unknown): ReviewBatchOutcome {
  const root = isRecord(data) ? data : {};
  const results = isRecord(root.results) ? root.results : {};
  const photos = readReviewOutcome({ results: results.photos, emails: root.emails });
  return {
    listings: readItemResults(results.listings, "business_id"),
    photos: photos.results,
    text_edits: readItemResults(results.text_edits, "id"),
    emails: photos.emails,
  };
}

/** Saves every decision in one request. Empty kinds are left out. */
export async function submitReviewBatch(token: string, batch: ReviewBatch): Promise<ReviewBatchOutcome> {
  const body: Partial<ReviewBatch> = {};
  if (batch.listings.length > 0) body.listings = batch.listings;
  if (batch.photos.length > 0) body.photos = batch.photos;
  if (batch.text_edits.length > 0) body.text_edits = batch.text_edits;
  return readReviewBatchOutcome(await apiFetch<unknown>("/admin/reviews", { method: "POST", token, body: JSON.stringify(body) }));
}

export interface Rewrite {
  text: string;
  /** What Claude changed, and anything to check. */
  note: string;
}

/**
 * Asks Claude for a new version of the text in the box. `request` is what to change, in plain
 * words; empty asks for a livelier version. Saves nothing.
 */
export async function rewriteTextEdit(token: string, id: number, body: { text: string; request: string }, signal?: AbortSignal): Promise<Rewrite> {
  const data = await apiFetch<unknown>(`/admin/text-edits/${id}/rewrite`, { method: "POST", token, body: JSON.stringify(body), signal });
  const text = isRecord(data) ? str(data.text) : null;
  if (!text) throw new ApiError(502, "Claude didn't send a new version. Try again.");
  return { text, note: (isRecord(data) && str(data.note)) || "" };
}

/** The queue without the items that were saved, with the counts brought down to match. */
export function withoutReviewed(
  queue: ReviewQueue,
  saved: { listings: ReadonlySet<number>; photos: ReadonlySet<number>; text_edits: ReadonlySet<number> }
): ReviewQueue {
  let listings = 0;
  let photos = 0;
  let text = 0;
  const cards = queue.cards.flatMap((card) => {
    const listing = card.listing && saved.listings.has(card.business.id) ? null : card.listing;
    if (card.listing && !listing) listings++;
    const keptPhotos = card.photos.filter((photo) => !saved.photos.has(photo.id));
    photos += card.photos.length - keptPhotos.length;
    const keptEdits = card.text_edits.filter((edit) => !saved.text_edits.has(edit.id));
    text += card.text_edits.length - keptEdits.length;
    const next = { ...card, listing, photos: keptPhotos, text_edits: keptEdits };
    return listing || keptPhotos.length > 0 || keptEdits.length > 0 ? [next] : [];
  });
  const counts = {
    listings: Math.max(0, queue.counts.listings - listings),
    photos: Math.max(0, queue.counts.photos - photos),
    text: Math.max(0, queue.counts.text - text),
  };
  return { ...queue, cards, counts: { ...counts, all: counts.listings + counts.photos + counts.text } };
}

/**
 * Where the old review pages now go: the listings board's Approve tab, filtered by
 * ?type=…, keeping any other query parameters (PLAN §14; one board, Tessa 2026-12-21).
 */
export function reviewsHref(type: ReviewType, params: Record<string, string | string[] | undefined> = {}): string {
  const query = new URLSearchParams();
  query.set("tab", "approve");
  if (type !== "all") query.set("type", type);
  for (const [key, value] of Object.entries(params)) {
    if (key === "type" || key === "tab" || value === undefined) continue;
    for (const one of Array.isArray(value) ? value : [value]) query.append(key, one);
  }
  return `/admin/team/listings?${query.toString()}`;
}
