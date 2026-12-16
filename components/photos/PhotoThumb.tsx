import Image from "next/image";
import type { CSSProperties } from "react";
import { isPublicStorageUrl } from "@/lib/photos/storageUrls";

/**
 * The 480 px preview the website makes at an admin's upload, stored next to the photo as
 * `<name>_thumb.jpg` (API migration 051). The API's `preview_url` points at it when there
 * is one. It is already small, so it is shown as it is. Owner uploads have none: the API
 * shows the photo itself, so what a reviewer sees is what gets published.
 */
export function isStoredThumbnailUrl(src: string): boolean {
  try {
    return /_thumb\.(jpe?g|png|webp)$/i.test(new URL(src).pathname);
  } catch {
    return false;
  }
}

/**
 * Only public photos in this project's Supabase Storage go through Next's image optimiser
 * (next.config.ts allows nothing else; see lib/photos/storageUrls.ts), and not stored
 * thumbnails, which are already small. Private photos waiting for review are shown through
 * signed URLs that change on every request and expire within the hour; optimising those
 * would only add billed transformations, so they, and local previews (blob: URLs), are
 * shown as-is.
 */
export function isOptimizableImageUrl(src: string): boolean {
  return isPublicStorageUrl(src) && !isStoredThumbnailUrl(src);
}

/**
 * A photo thumbnail, cropped to fill its box (or, with `fit="contain"`, whole, with the
 * background showing around it), or a placeholder when there's nothing to show.
 */
export default function PhotoThumb({
  src,
  alt,
  sizes,
  className = "aspect-square rounded-[12px]",
  fit = "cover",
  framing,
}: {
  src: string | null;
  alt: string;
  /** The `sizes` hint for optimised images, e.g. "(min-width: 768px) 25vw, 50vw". */
  sizes: string;
  /** Shape and corners; defaults to a rounded square. */
  className?: string;
  /** "contain" shows the whole photo, for reviewing it; "cover" (default) crops it to fill. */
  fit?: "cover" | "contain";
  /** How a cropped photo sits in its frame (focusStyle: focal point and zoom; API 056/057). */
  framing?: CSSProperties;
}) {
  const fitClass = fit === "contain" ? "object-contain" : "object-cover";
  const style = fit === "cover" ? framing : undefined;
  return (
    <div className={`relative overflow-hidden bg-[#efe9dc] ${className}`}>
      {!src ? (
        <span className="absolute inset-0 flex items-center justify-center p-3 text-center font-body text-[12px] text-[#596155]">
          No preview
        </span>
      ) : isOptimizableImageUrl(src) ? (
        <Image src={src} alt={alt} fill sizes={sizes} className={fitClass} style={style} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- thumbnail, signed or local URL; see isOptimizableImageUrl
        <img src={src} alt={alt} loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full ${fitClass}`} style={style} />
      )}
    </div>
  );
}
