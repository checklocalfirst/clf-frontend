/**
 * The multipart fields every photo upload sends with the file (API migration 051).
 * Owner uploads (lib/photos/ownerPhotos.ts) and admin uploads (lib/admin/photos.ts)
 * share this so the field names live in one place.
 */
import type { PhotoDetails } from "../compressImage";

/**
 * Adds the size and blur preview to `form`, and the thumbnail file when `withThumbnail`.
 * Anything this browser couldn't make is left out; the API then stores the photo without
 * it, as before.
 *
 * Only admin uploads send the thumbnail. The API doesn't keep an owner's (it could show
 * something other than the photo the reviewer approves), so sending it would only cost
 * the owner's data.
 */
export function appendPhotoDetails(
  form: FormData,
  details: PhotoDetails | null | undefined,
  { withThumbnail }: { withThumbnail: boolean }
): void {
  if (!details) return;
  form.append("width", String(details.width));
  form.append("height", String(details.height));
  if (details.blurDataUrl) form.append("blur_data_url", details.blurDataUrl);
  if (withThumbnail && details.thumbnail) form.append("thumbnail", details.thumbnail, details.thumbnail.name);
}
