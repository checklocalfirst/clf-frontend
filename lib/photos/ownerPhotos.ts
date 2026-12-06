/**
 * The owner's photo routes (PLAN §10.2): upload to the private review queue, list every
 * photo with its status, delete.
 */
import { apiFetch } from "../api";
import type { PhotoDetails } from "../compressImage";
import type { PhotoType } from "../directory";
import { appendPhotoDetails } from "./photoForm";
import { placementFromPhotoType, type OwnerPhoto, type PhotoPlacement, type PhotoStatus } from "./model";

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
  photo_type?: PhotoType | null;
  preview_url?: string | null;
  photo_url?: string | null;
  caption?: string | null;
  created_at?: string | null;
}

export function toOwnerPhoto(raw: OwnerPhotoResponse): OwnerPhoto {
  return {
    id: raw.id,
    status: raw.status ?? (raw.approved ? "approved" : "pending"),
    placement: raw.placement ?? placementFromPhotoType(raw.photo_type),
    photo_type: raw.photo_type ?? null,
    preview_url: raw.preview_url ?? raw.photo_url ?? null,
    caption: raw.caption ?? null,
    created_at: raw.created_at ?? null,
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
  /** Size, thumbnail and blur preview from preparePhotoForUpload, sent with the file. */
  details?: PhotoDetails | null;
  /** Upload progress from 0 to 1. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Sends one photo to the review queue. It stays private until an admin approves it. */
export async function uploadOwnerPhoto(
  token: string,
  slug: string,
  file: File,
  { caption, details, onProgress, signal }: UploadOptions = {}
): Promise<OwnerPhoto> {
  const form = new FormData();
  form.append("photo", file, file.name);
  const trimmedCaption = caption?.trim();
  if (trimmedCaption) form.append("caption", trimmedCaption);
  appendPhotoDetails(form, details);

  const { photo } = await apiFetch<{ photo: OwnerPhotoResponse }>(photosPath(slug), {
    method: "POST",
    token,
    body: form,
    signal,
    onUploadProgress: onProgress,
  });
  // The response only has id, status and preview_url; fill in what we already know.
  return toOwnerPhoto({
    status: "pending",
    caption: trimmedCaption ?? null,
    created_at: new Date().toISOString(),
    ...photo,
  });
}

/** Deletes the photo and its file. An approved photo comes off the listing straight away. */
export function deleteOwnerPhoto(token: string, slug: string, photoId: number): Promise<void> {
  return apiFetch<void>(`${photosPath(slug)}/${photoId}`, { method: "DELETE", token });
}
