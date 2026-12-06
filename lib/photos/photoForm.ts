/**
 * The multipart fields every photo upload sends with the file (API migration 051).
 * Owner uploads (lib/photos/ownerPhotos.ts) and admin uploads (lib/admin/photos.ts)
 * share this so the field names live in one place.
 */
import type { PhotoDetails } from "../compressImage";

/**
 * Adds the thumbnail file and the size and blur preview to `form`. Anything this browser
 * couldn't make is left out; the API then stores the photo without it, as before.
 */
export function appendPhotoDetails(form: FormData, details: PhotoDetails | null | undefined): void {
  if (!details) return;
  form.append("width", String(details.width));
  form.append("height", String(details.height));
  if (details.blurDataUrl) form.append("blur_data_url", details.blurDataUrl);
  if (details.thumbnail) form.append("thumbnail", details.thumbnail, details.thumbnail.name);
}
