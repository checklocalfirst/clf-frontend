import { apiFetch, type Paginated } from "../api";
import type { PhotoDetails } from "../compressImage";
import type { Photo, PhotoType } from "../directory";
import { appendPhotoDetails } from "../photos/photoForm";
import { GALLERY_SPOT, singleSpotsFor, spotOf, type PhotoPlacement, type PhotoSpot, type PhotoStatus, type TimelineSlot } from "../photos/model";

/* ── Per-business photos (/admin/businesses/[id]/photos) ─────────────── */

/**
 * A row from GET /admin/businesses/:id/photos. Since the review queue (API migration 042)
 * a photo can be waiting or declined, with no public URL yet; older API versions send
 * neither `status` nor `preview_url`, so both are optional.
 */
export type AdminPhoto = Omit<Photo, "photo_url"> & {
  photo_url: string | null;
  status?: PhotoStatus;
  review_note?: string | null;
  /** Small version for grids: the 480 px thumbnail when there is one (API 051), else the photo. */
  preview_url?: string | null;
  /** The photo itself, for "open full size". Older APIs leave it out. */
  full_url?: string | null;
};

export function adminPhotoStatus(photo: AdminPhoto): PhotoStatus {
  return photo.status ?? (photo.approved ? "approved" : "pending");
}

export function listAdminPhotos(token: string, businessId: number): Promise<AdminPhoto[]> {
  return apiFetch<AdminPhoto[]>(`/admin/businesses/${businessId}/photos`, { token });
}

export function uploadPhoto(
  token: string,
  businessId: number,
  file: File,
  photo_type: PhotoType,
  display_order?: number,
  timeline_slot?: 1 | 2 | 3,
  details?: PhotoDetails | null
): Promise<Photo> {
  const form = new FormData();
  form.append("photo", file);
  form.append("photo_type", photo_type);
  appendPhotoDetails(form, details, { withThumbnail: true });
  if (display_order !== undefined) form.append("display_order", String(display_order));
  // Required by the backend when photo_type is "timeline", must be omitted otherwise
  if (photo_type === "timeline" && timeline_slot !== undefined) {
    form.append("timeline_slot", String(timeline_slot));
  }
  return apiFetch<Photo>(`/admin/businesses/${businessId}/photos`, {
    method: "POST",
    token,
    body: form,
  });
}

export function approvePhoto(token: string, photoId: number, approved: boolean): Promise<Photo> {
  return apiFetch<Photo>(`/admin/photos/${photoId}/approve`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ approved }),
  });
}

export function updatePhoto(
  token: string,
  photoId: number,
  patch: { photo_type?: PhotoType; display_order?: number; timeline_slot?: 1 | 2 | 3; focal_x?: number | null; focal_y?: number | null; focal_zoom?: number | null }
): Promise<Photo> {
  return apiFetch<Photo>(`/admin/photos/${photoId}`, {
    method: "PUT",
    token,
    body: JSON.stringify(patch),
  });
}

/** Puts a business's gallery photos in this order, first shown first; answers with every photo. */
export function reorderAdminPhotos(token: string, businessId: number, photoIds: readonly number[]): Promise<AdminPhoto[]> {
  return apiFetch<AdminPhoto[]>(`/admin/businesses/${businessId}/photos/order`, {
    method: "PUT",
    token,
    body: JSON.stringify({ photo_ids: photoIds }),
  });
}

export function deletePhoto(token: string, photoId: number): Promise<void> {
  return apiFetch<void>(`/admin/photos/${photoId}`, {
    method: "DELETE",
    token,
  });
}

/* ── Review queue (/admin/photos) ─────────────────────────────────────── */

/** An owner's photo waiting for review (GET /admin/photos?status=pending). */
export interface QueuedPhoto {
  id: number;
  /** business_tier decides whether the reviewer is offered the timeline milestones. */
  business: { id: number; name: string; slug: string; business_tier?: string };
  /** Signed URL to the small thumbnail (API 051), or to the photo itself; valid for about an hour. */
  preview_url: string | null;
  /** Signed URL to the photo itself, for "open full size". Older APIs leave it out. */
  full_url?: string | null;
  caption: string | null;
  /** The spot the owner asked for (PLAN §13), with its milestone for the timeline. Older APIs leave these out. */
  placement?: PhotoPlacement | null;
  timeline_slot?: TimelineSlot | null;
  uploaded_at: string;
}

/** Pages fetched at most, as a guard: 20 waiting photos per business keeps the real queue far smaller. */
const QUEUE_PAGE_LIMIT = 100;
const QUEUE_MAX_PAGES = 20;

/**
 * Every photo waiting for review, oldest first, across every business. The API pages this
 * list ({ data, pagination }), so this reads each page in turn: a reviewer must never miss
 * a photo just because it fell past the first page.
 */
export async function listPhotoQueue(token: string): Promise<QueuedPhoto[]> {
  const photos: QueuedPhoto[] = [];
  for (let page = 1; page <= QUEUE_MAX_PAGES; page += 1) {
    const result = await apiFetch<Paginated<QueuedPhoto>>(
      `/admin/photos?status=pending&page=${page}&limit=${QUEUE_PAGE_LIMIT}`,
      { token }
    );
    photos.push(...result.data);
    if (page >= result.pagination.totalPages) break;
  }
  return photos;
}

/** One decision in a POST /admin/photos/review batch. A decline always carries a note. */
export type ReviewDecision =
  | { photo_id: number; decision: "approve"; placement: PhotoPlacement; timeline_slot?: TimelineSlot; note?: string }
  | { photo_id: number; decision: "reject"; note: string };

export interface ReviewResult {
  photo_id: number;
  ok: boolean;
  /** Why this decision wasn't saved, for the admin. */
  error: string | null;
  /** The API's reason code when it wasn't saved, e.g. PHOTO_ALREADY_REVIEWED (decided in another tab). */
  code: string | null;
}

export interface ReviewEmail {
  business_id: number;
  /** The owner got one email listing every decision for their business. */
  sent: boolean;
  error: string | null;
}

export interface ReviewOutcome {
  results: ReviewResult[];
  /** Empty when the API doesn't report emails. */
  emails: ReviewEmail[];
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * Reads the review response. PLAN §10.2 only says "results per photo", so this expects
 * `{ results: [{ photo_id, ok, error? }], emails: [{ business_id, sent, error? }] }` and
 * also copes with a bare array of results, or `id`/`success` instead of `photo_id`/`ok`.
 * A result with no `ok` counts as saved unless it carries an error.
 */
export function readReviewOutcome(body: unknown): ReviewOutcome {
  const root = isRecord(body) ? body : {};
  const rawResults = Array.isArray(body) ? body : Array.isArray(root.results) ? root.results : [];
  const rawEmails = Array.isArray(root.emails) ? root.emails : [];

  const results: ReviewResult[] = rawResults.filter(isRecord).flatMap((r) => {
    const photoId = typeof r.photo_id === "number" ? r.photo_id : typeof r.id === "number" ? r.id : null;
    if (photoId === null) return [];
    const error = errorText(r.error);
    const ok = typeof r.ok === "boolean" ? r.ok : typeof r.success === "boolean" ? r.success : error === null;
    const code = typeof r.code === "string" && !ok ? r.code : null;
    return [{ photo_id: photoId, ok, error: ok ? null : (error ?? "This decision wasn't saved. Try again."), code }];
  });

  const emails: ReviewEmail[] = rawEmails.filter(isRecord).flatMap((e) =>
    typeof e.business_id === "number"
      ? [{ business_id: e.business_id, sent: e.sent === true, error: errorText(e.error) }]
      : []
  );

  return { results, emails };
}

/** Saves a batch of decisions in one request; the API emails each owner once. */
export async function submitPhotoReview(token: string, decisions: ReviewDecision[]): Promise<ReviewOutcome> {
  const body = await apiFetch<unknown>("/admin/photos/review", {
    method: "POST",
    token,
    body: JSON.stringify({ decisions }),
  });
  return readReviewOutcome(body);
}

/* ── Spots in review (PLAN §13) ───────────────────────────────────────── */

/** Where the owner asked for this photo to go: the gallery when they didn't say. */
export function requestedSpot(photo: Pick<QueuedPhoto, "placement" | "timeline_slot">): PhotoSpot {
  return spotOf({ placement: photo.placement ?? null, timeline_slot: photo.timeline_slot ?? null }) ?? GALLERY_SPOT;
}

/**
 * The spots a reviewer can put this photo in. Timeline milestones are Premium, so they're
 * offered for Premium businesses, and for any photo whose owner asked for one.
 */
export function reviewSpotsFor(photo: QueuedPhoto): PhotoSpot[] {
  const premium = photo.business.business_tier === "premium" || photo.placement === "timeline";
  const [main, feature, portrait, logo, ...milestones] = singleSpotsFor(premium);
  return [main, feature, portrait, logo, GALLERY_SPOT, ...milestones];
}
