import Image from "next/image";

/**
 * The 480 px preview the website makes at upload and stores next to each photo as
 * `<name>_thumb.jpg` (API migration 051). The API's `preview_url` points at it when there
 * is one. It is already small, so it is shown as it is.
 */
export function isStoredThumbnailUrl(src: string): boolean {
  try {
    return /_thumb\.(jpe?g|png|webp)$/i.test(new URL(src).pathname);
  } catch {
    return false;
  }
}

/**
 * Only public Supabase Storage URLs go through Next's image optimiser (next.config.ts
 * allows nothing else), and not stored thumbnails, which are already small. Private
 * photos waiting for review are shown through signed URLs that change on every request
 * and expire within the hour; optimising those would only add billed transformations,
 * so they, and local previews (blob: URLs), are shown as-is.
 */
export function isOptimizableImageUrl(src: string): boolean {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".supabase.co") &&
      url.pathname.startsWith("/storage/v1/object/public/") &&
      !isStoredThumbnailUrl(src)
    );
  } catch {
    return false;
  }
}

/** A cropped photo thumbnail, or a placeholder when there's nothing to show. */
export default function PhotoThumb({
  src,
  alt,
  sizes,
  className = "aspect-square rounded-[12px]",
}: {
  src: string | null;
  alt: string;
  /** The `sizes` hint for optimised images, e.g. "(min-width: 768px) 25vw, 50vw". */
  sizes: string;
  /** Shape and corners; defaults to a rounded square. */
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-[#efe9dc] ${className}`}>
      {!src ? (
        <span className="absolute inset-0 flex items-center justify-center p-3 text-center font-body text-[12px] text-[#596155]">
          No preview
        </span>
      ) : isOptimizableImageUrl(src) ? (
        <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- thumbnail, signed or local URL; see isOptimizableImageUrl
        <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}
