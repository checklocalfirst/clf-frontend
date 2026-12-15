/**
 * The owner's photo routes (PLAN §10.2, §13): upload to the private review queue (into a
 * spot, or the gallery), list every photo with its status, move an approved photo to another
 * spot, delete.
 */
import { apiFetch } from "../api";
import type { PhotoDetails } from "../compressImage";
import type { PhotoType } from "../directory";
import { appendPhotoDetails } from "./photoForm";
import {
  isTimelineSlot,
  placementFromPhotoType,
  type OwnerPhoto,
  type PhotoPlacement,
  type PhotoSpot,
  type PhotoStatus,
} from "./model";

/** The API allows at most this many photos in review per business. */
export const MAX_PENDING_PHOTOS = 20;

/**
 * A photo row as the API sends it. `status` and `placement` arrive with the review queue
 * (API migration 042); before that, rows only had `approved` and `photo_type`. Reading
 * both keeps this page working while the two apps deploy separately.
 */
export interface OwnerPhotoResponse {
  id: number;
  status?: PhotoStatus;
  approved?: boolean;
  placement?: PhotoPlacement | null;
  timeline_slot?: number | null;
  photo_type?: PhotoType | null;
  preview_url?: string | null;
  full_url?: string | null;
  photo_url?: string | null;
  caption?: string | null;
  created_at?: string | null;
  review_emailed?: boolean | null;
  width?: number | null;
  height?: number | null;
  focal_x?: number | null;
  focal_y?: number | null;
  focal_zoom?: number | null;
}

export function toOwnerPhoto(raw: OwnerPhotoResponse): OwnerPhoto {
  return {
    id: raw.id,
    status: raw.status ?? (raw.approved ? "approved" : "pending"),
    placement: raw.placement ?? placementFromPhotoType(raw.photo_type),
    timeline_slot: isTimelineSlot(raw.timeline_slot) ? raw.timeline_slot : null,
    photo_type: raw.photo_type ?? null,
    preview_url: raw.preview_url ?? raw.photo_url ?? null,
    full_url: raw.full_url ?? raw.photo_url ?? null,
    caption: raw.caption ?? null,
    created_at: raw.created_at ?? null,
    review_emailed: raw.review_emailed ?? null,
    width: raw.width ?? null,
    height: raw.height ?? null,
    focal_x: raw.focal_x ?? null,
    focal_y: raw.focal_y ?? null,
    focal_zoom: raw.focal_zoom ?? null,
  };
}

function photosPath(slug: string): string {
  return `/businesses/${encodeURIComponent(slug)}/photos`;
}

/** Every photo the owner has sent, whatever its status. */
export async function listOwnerPhotos(token: string, slug: string): Promise<OwnerPhoto[]> {
  const rows = await apiFetch<OwnerPhotoResponse[]>(`/businesses/${encodeURIComponent(slug)}/owner/photos`, {
    token,
  });
  return rows.map(toOwnerPhoto);
}

export interface UploadOptions {
  caption?: string;
  /** Size and blur preview from preparePhotoForUpload, sent with the file (the thumbnail is not: see appendPhotoDetails). */
  details?: PhotoDetails | null;
  /** The spot the owner wants it in. Left out, it goes to the gallery. The reviewer can still change it. */
  spot?: PhotoSpot;
  /** Upload progress from 0 to 1. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Sends one photo to the review queue. It stays private until an admin approves it. */
export async function uploadOwnerPhoto(
  token: string,
  slug: string,
  file: File,
  { caption, details, spot, onProgress, signal }: UploadOptions = {}
): Promise<OwnerPhoto> {
  const form = new FormData();
  form.append("photo", file, file.name);
  const trimmedCaption = caption?.trim();
  if (trimmedCaption) form.append("caption", trimmedCaption);
  appendPhotoDetails(form, details, { withThumbnail: false });
  if (spot) appendSpot(form, spot);

  const { photo } = await apiFetch<{ photo: OwnerPhotoResponse }>(photosPath(slug), {
    method: "POST",
    token,
    body: form,
    signal,
    onUploadProgress: onProgress,
  });
  // Older APIs answered with only id, status and preview_url; fill in what we already know.
  return toOwnerPhoto({
    status: "pending",
    caption: trimmedCaption ?? null,
    created_at: new Date().toISOString(),
    ...(spot ? spotBody(spot) : {}),
    ...photo,
  });
}

function appendSpot(form: FormData, spot: PhotoSpot) {
  form.append("placement", spot.placement);
  if (spot.placement === "timeline") form.append("timeline_slot", String(spot.slot));
}

function spotBody(spot: PhotoSpot): { placement: PhotoPlacement; timeline_slot?: number } {
  return spot.placement === "timeline" ? { placement: spot.placement, timeline_slot: spot.slot } : { placement: spot.placement };
}

export interface MoveResult {
  photo: OwnerPhoto;
  /** The photo that was in that spot and is now in the gallery, if there was one. */
  movedToGalleryId: number | null;
}

/**
 * Puts an approved photo in another spot, straight away (it was already reviewed). The photo
 * that held a single spot moves to the gallery. A photo in review can't be moved (409).
 */
export async function moveOwnerPhoto(token: string, slug: string, photoId: number, spot: PhotoSpot): Promise<MoveResult> {
  const result = await apiFetch<{ photo: OwnerPhotoResponse; moved_to_gallery_id?: number | null }>(
    `${photosPath(slug)}/${photoId}`,
    { method: "PATCH", token, body: JSON.stringify(spotBody(spot)) }
  );
  return { photo: toOwnerPhoto(result.photo), movedToGalleryId: result.moved_to_gallery_id ?? null };
}

/** Deletes the photo and its file. An approved photo comes off the listing straight away. */
export function deleteOwnerPhoto(token: string, slug: string, photoId: number): Promise<void> {
  return apiFetch<void>(`${photosPath(slug)}/${photoId}`, { method: "DELETE", token });
}

/** Puts the gallery's photos in this order, first shown first. Straight away; no review. */
export async function reorderOwnerPhotos(token: string, slug: string, photoIds: readonly number[]): Promise<OwnerPhoto[]> {
  const rows = await apiFetch<OwnerPhotoResponse[]>(`${photosPath(slug)}/order`, {
    method: "PUT",
    token,
    body: JSON.stringify({ photo_ids: photoIds }),
  });
  return rows.map(toOwnerPhoto);
}

/** Saves where the listing's frames center a photo (0-100 each, or both null for the middle). */
export async function setOwnerPhotoFocus(
  token: string,
  slug: string,
  photoId: number,
  focus: { focal_x: number | null; focal_y: number | null; focal_zoom?: number | null }
): Promise<OwnerPhoto> {
  const row = await apiFetch<OwnerPhotoResponse>(`${photosPath(slug)}/${photoId}/focus`, {
    method: "PATCH",
    token,
    body: JSON.stringify(focus),
  });
  return toOwnerPhoto(row);
}
