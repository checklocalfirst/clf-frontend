import { apiFetch } from "../api";
import type { PhotoType } from "../directory";

/**
 * "Add photos from a website" on an admin's business Photos tab. The browser can't read
 * another site's pages, so the API does the fetching (and refuses private addresses):
 *
 *   1. scanForPhotos: the photos the API found on a page, or the one photo a link points to.
 *   2. The admin picks the ones to keep, and which is the main photo and the owner photo.
 *   3. fetchPhotoFile: each chosen photo's bytes, as a File, which then goes through the
 *      normal admin upload (compress, size, thumbnail, blur preview), so an imported
 *      photo is stored, approved and shown exactly like one uploaded by hand.
 */

export type FoundPhotoSource = "share" | "page" | "background" | "script" | "link";

export interface FoundPhoto {
  url: string;
  /** Where on the page it was found: "share" is the page's own share image, often its best photo. */
  source: FoundPhotoSource;
  alt: string | null;
}

export interface PhotoScan {
  /** The page that was read, after redirects. */
  page_url: string;
  title: string | null;
  /** Every page the API read: the pasted one, then a few of the same site's Shop, Gallery, About... pages. */
  pages_read?: string[];
  images: FoundPhoto[];
}

/** Short names for the pages read, for "Looked at: home, shop, about". */
export function pageNames(pages: readonly string[]): string[] {
  return pages.map((page) => {
    try {
      const path = new URL(page).pathname.replace(/\/+$/, "");
      return path ? decodeURIComponent(path.split("/").pop() ?? path).replace(/[-_]+/g, " ") : "home page";
    } catch {
      return page;
    }
  });
}

export function scanForPhotos(token: string, businessId: number, url: string): Promise<PhotoScan> {
  return apiFetch<PhotoScan>(`/admin/businesses/${businessId}/photos/from-website`, {
    method: "POST",
    token,
    body: JSON.stringify({ url }),
  });
}

interface FetchedPhoto {
  url: string;
  content_type: string;
  /** base64 */
  data: string;
  bytes: number;
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** A readable file name for a photo from the web: its own name when it has one. */
export function fileNameFor(url: string, contentType: string): string {
  const extension = EXTENSIONS[contentType] ?? "jpg";
  let base = "";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    base = decodeURIComponent(last).replace(/\.[a-z0-9]+$/i, "");
  } catch {
    base = "";
  }
  base = base.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${base || "website-photo"}.${extension}`;
}

export function base64ToBytes(data: string): Uint8Array<ArrayBuffer> {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** One chosen photo, fetched by the API, as a File ready for the normal admin upload. */
export async function fetchPhotoFile(token: string, businessId: number, url: string): Promise<File> {
  const photo = await apiFetch<FetchedPhoto>(`/admin/businesses/${businessId}/photos/from-website/photo`, {
    method: "POST",
    token,
    body: JSON.stringify({ url }),
  });
  return new File([base64ToBytes(photo.data)], fileNameFor(photo.url, photo.content_type), {
    type: photo.content_type,
    lastModified: Date.now(),
  });
}

/** What the admin chose for one found photo. */
export type ImportRole = "main" | "owner" | "gallery";

export interface ImportStep {
  url: string;
  photo_type: PhotoType;
  /** Gallery photos keep the page's order, after the gallery photos already there. */
  display_order?: number;
}

/**
 * The uploads to make, in order: the main photo, then the owner photo, then the gallery in
 * the order the photos were found. `chosen` maps each ticked photo to its role.
 */
export function planImport(found: readonly FoundPhoto[], chosen: ReadonlyMap<string, ImportRole>, galleryCount: number): ImportStep[] {
  const ordered = found.filter((photo) => chosen.has(photo.url));
  const main = ordered.filter((photo) => chosen.get(photo.url) === "main").slice(0, 1);
  const owner = ordered.filter((photo) => chosen.get(photo.url) === "owner").slice(0, 1);
  const gallery = ordered.filter((photo) => chosen.get(photo.url) === "gallery");
  return [
    ...main.map((photo) => ({ url: photo.url, photo_type: "listing" as const })),
    ...owner.map((photo) => ({ url: photo.url, photo_type: "owner" as const })),
    ...gallery.map((photo, index) => ({ url: photo.url, photo_type: "gallery" as const, display_order: galleryCount + index })),
  ];
}

/**
 * Gives `url` the role, keeping at most one main photo and one owner photo: choosing a new
 * main (or owner) photo makes the previous one a gallery photo, never drops it.
 */
export function chooseRole(chosen: ReadonlyMap<string, ImportRole>, url: string, role: ImportRole | null): Map<string, ImportRole> {
  const next = new Map(chosen);
  if (role === null) {
    next.delete(url);
    return next;
  }
  if (role !== "gallery") {
    for (const [other, otherRole] of next) if (other !== url && otherRole === role) next.set(other, "gallery");
  }
  next.set(url, role);
  return next;
}
