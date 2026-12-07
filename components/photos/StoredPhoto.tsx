import Image, { type ImageProps } from "next/image";
import type { CardPhoto } from "@/lib/directory";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

type StoredPhotoProps = Omit<ImageProps, "src" | "unoptimized" | "fill" | "width" | "height" | "placeholder" | "blurDataURL" | "loading" | "fetchPriority" | "priority" | "preload"> & {
  photo: Pick<CardPhoto, "url" | "blur_data_url">;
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
 * lazily unless `important`. `sizes` is required: say how wide the photo is shown,
 * or phones download desktop-sized files.
 */
export default function StoredPhoto({ photo, alt, important = false, className = "object-cover", sizes, ...rest }: StoredPhotoProps & { sizes: string }) {
  return (
    <Image
      {...rest}
      src={photo.url}
      unoptimized={skipsImageOptimiser(photo.url)}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      placeholder={photo.blur_data_url ? "blur" : "empty"}
      blurDataURL={photo.blur_data_url ?? undefined}
      loading={important ? "eager" : "lazy"}
      fetchPriority={important ? "high" : "auto"}
    />
  );
}
