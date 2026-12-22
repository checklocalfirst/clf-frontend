import { apiFetch } from "../api";
import { preparePhotoForUpload } from "../compressImage";
import { isPublicStorageUrl } from "../photos/storageUrls";

/**
 * Photos the team took, kept in the planner's Photos tab instead of a shared drive. They
 * never show on a listing. Posts can use them like listing photos: their ids are negative,
 * so the two kinds never mix up.
 */
export interface TeamPhoto {
  id: number;
  /** Null for Reno and general photos. */
  business_id: number | null;
  url: string;
  /** A small copy, or the photo itself. */
  thumb: string;
}

/** Newest first. */
export function listTeamPhotos(token: string): Promise<TeamPhoto[]> {
  return apiFetch<TeamPhoto[]>("/team/social/photos", { token });
}

/** Checks and shrinks a photo in the browser, then uploads it. Throws ImageCheckError when it can't be used. */
export async function addTeamPhoto(token: string, file: File, businessId: number | null): Promise<TeamPhoto> {
  const { file: photo, details } = await preparePhotoForUpload(file);
  const form = new FormData();
  if (businessId) form.append("business_id", String(businessId));
  form.append("photo", photo, photo.name);
  if (details.thumbnail) form.append("thumbnail", details.thumbnail, details.thumbnail.name);
  return apiFetch<TeamPhoto>("/team/social/photos", { method: "POST", token, body: form });
}

export async function deleteTeamPhoto(token: string, id: number): Promise<void> {
  await apiFetch(`/team/social/photos/${id}`, { method: "DELETE", token });
}

/** A link that saves the photo as `name`. Photos on another site can only be opened. */
export function saveLink(url: string, name: string): string {
  const extension = url.match(/\.(jpe?g|png|webp|gif)$/i)?.[0] ?? "";
  return isPublicStorageUrl(url) ? `${url}?download=${encodeURIComponent(name + extension)}` : url;
}
