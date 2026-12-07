/**
 * The listing page's hero (`app/businesses/[slug]/_components/HeroPhoto.tsx`): which photo
 * leads the page, and how it fits the band.
 *
 * Owners mostly upload portrait or near-square phone photos. Cropping those to fill a wide
 * band keeps only a thin strip from the middle and enlarges them past their own size, so
 * they come out soft. So only wide, large photos fill the band ("cover"); every other photo
 * is shown whole ("contain"), over a blurred copy of itself that fills the rest of the band.
 * The decision uses the size stored at upload (API migration 051).
 */
import type { CSSProperties } from "react";
import { toCardPhoto, type CardPhoto, type Photo } from "@/lib/directory";
import type { OwnerPhoto } from "@/lib/photos/model";

/** Band height in CSS pixels. Must match HeroPhoto's classes (`h-[240px] md:h-[560px]`). */
export const HERO_HEIGHT = { phone: 240, desktop: 560 } as const;

/** A photo at least this much wider than tall fills the band, losing a little top and bottom. */
export const HERO_WIDE_RATIO = 1.4;

/** ...if it is also at least this many pixels wide, so filling a desktop band doesn't enlarge it. */
export const HERO_COVER_MIN_WIDTH = 1600;

export type HeroFit = "cover" | "contain";

export interface HeroLayout {
  fit: HeroFit;
  /** next/image `sizes`: how wide the photo is shown at each breakpoint. */
  sizes: string;
  /** For a photo shown whole: the box it sits in, never larger than the file itself. */
  box?: CSSProperties;
}

/** The band's width: full width from md (768px), the page margins (16px each side) below. */
const BAND_SIZES = "(min-width: 768px) 100vw, calc(100vw - 32px)";

/**
 * For a photo of unknown shape: as wide as the band is tall, which is right for a square
 * and more than enough for a portrait (most owners' photos). A wide one comes out a little
 * soft; asking for the band's width instead would download 5-10 times the bytes for every
 * portrait, to show it 373px wide.
 */
const SQUARE_GUESS_SIZES = `(min-width: 768px) ${HERO_HEIGHT.desktop}px, ${HERO_HEIGHT.phone}px`;

/**
 * The hero is the main photo (placement `listing`), or else the first gallery photo. The
 * gallery below never repeats it. `photos` are the approved ones, in display order.
 */
export function chooseHero<P extends Pick<Photo, "photo_type">>(photos: P[]): { hero: P | null; gallery: P[] } {
  const gallery = photos.filter((p) => p.photo_type === "gallery");
  const main = photos.find((p) => p.photo_type === "listing");
  if (main) return { hero: main, gallery };
  const [first = null, ...rest] = gallery;
  return { hero: first, gallery: rest };
}

/**
 * The hero of the owner's private preview (/dashboard/me): the photo the public page leads
 * with, full size. A live listing's public photos carry their stored size and blur. Before
 * the listing is live there are none, so it's the owner's approved main photo (or first
 * gallery photo): full size when the API sends `full_url`, else its preview.
 */
export function previewHero(publicPhotos: readonly Photo[], ownerPhotos: readonly OwnerPhoto[]): CardPhoto | null {
  const { hero } = chooseHero(publicPhotos.filter((p) => p.approved));
  if (hero) return toCardPhoto(hero);
  const approved = ownerPhotos.filter((p) => p.status === "approved");
  const own = approved.find((p) => p.placement === "main") ?? approved.find((p) => p.placement === "gallery");
  const url = own?.full_url ?? own?.preview_url;
  return url ? { url, width: null, height: null, blur_data_url: null } : null;
}

/** How the hero photo fits the band, from its stored size. */
export function heroLayout(photo: Partial<Pick<CardPhoto, "width" | "height">>): HeroLayout {
  const { width, height } = photo;
  // Photos from before migration 051 have no stored size. Show them whole (never crop
  // what we can't measure), at a size that suits the usual portrait or square.
  if (!width || !height) return { fit: "contain", sizes: SQUARE_GUESS_SIZES };

  const ratio = width / height;
  if (ratio >= HERO_WIDE_RATIO && width >= HERO_COVER_MIN_WIDTH) return { fit: "cover", sizes: BAND_SIZES };

  // Whole, at the band's height, but never wider than the file itself.
  const shownWidth = (bandHeight: number) => Math.min(Math.round(bandHeight * ratio), width);
  return {
    fit: "contain",
    sizes: `(min-width: 768px) ${shownWidth(HERO_HEIGHT.desktop)}px, ${shownWidth(HERO_HEIGHT.phone)}px`,
    box: { aspectRatio: `${width} / ${height}`, maxWidth: `min(100%, ${width}px)`, maxHeight: `${height}px` },
  };
}
