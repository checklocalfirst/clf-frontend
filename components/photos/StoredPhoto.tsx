import Image, { type ImageProps } from "next/image";
import type { CardPhoto } from "@/lib/directory";
import { focusStyle } from "@/lib/photos/focus";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

type StoredPhotoProps = Omit<ImageProps, "src" | "unoptimized" | "fill" | "width" | "height" | "placeholder" | "blurDataURL" | "loading" | "fetchPriority" | "priority" | "preload"> & {
  photo: Pick<CardPhoto, "url" | "blur_data_url" | "focal_x" | "focal_y" | "focal_zoom">;
  /**
   * The image most likely to be the page's largest paint (the first result card, the first
   * gallery photo): load it at once and ahead of other images instead of lazily. Use on at
   * most one image per page, or they compete for bandwidth. See docs/ARCHITECTURE.md.
   */
  important?: boolean;
};

/**
 * A business photo filling its container (give the container a size or aspect ratio,
 * so nothing shifts while it loads). Goes through next/image like every public photo
 * (a URL the optimiser wouldn't accept is shown as it is, see skipsImageOptimiser),
 * shows the photo's stored blur preview (migration 051) until it arrives, and loads
 * lazily unless `important`. A cropped photo (object-cover) keeps its saved focal point
 * and zoom (API 056/057) in view (the container must be overflow-hidden); `focus={false}` turns that off for a photo shown whole.
 * `sizes` is required: say how wide the photo is shown,
 * or phones download desktop-sized files.
 */
export default function StoredPhoto({ photo, alt, important = false, className = "object-cover", sizes, focus = true, style, ...rest }: StoredPhotoProps & { sizes: string; focus?: boolean }) {
  const framing = focus ? focusStyle(photo) : undefined;
  return (
    <Image
      {...rest}
      src={photo.url}
      unoptimized={skipsImageOptimiser(photo.url)}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      style={framing ? { ...style, ...framing } : style}
      placeholder={photo.blur_data_url ? "blur" : "empty"}
      blurDataURL={photo.blur_data_url ?? undefined}
      loading={important ? "eager" : "lazy"}
      fetchPriority={important ? "high" : "auto"}
    />
  );
}
