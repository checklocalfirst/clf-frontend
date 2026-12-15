/**
 * The listing page's hero (`app/businesses/[slug]/_components/HeroPhoto.tsx`): which photo
 * leads the page, and the frame it fills.
 *
 * The frame follows the photo's shape (Tessa, Dec 2026). A wide photo runs across the page
 * under the name and buttons. A tall or square one (most owners' phone photos) takes the
 * right two thirds on a computer, with the address, hours and buttons stacked to its left.
 * Either way the photo fills its frame, cropped a little; its focal point (API 056, set
 * with "Adjust") decides which part stays in view, else the middle. This replaced showing
 * narrow photos whole over a blurred copy of themselves, which left smeared side panels.
 */
import type { Photo } from "@/lib/directory";

export type HeroShape = "wide" | "tall";

/** At least this much wider than tall counts as wide. */
export const HERO_WIDE_RATIO = 1.2;

/**
 * The frames, as width / height. Must match HeroPhoto's classes. On a computer a wide
 * frame stops growing taller at 720px, so in very wide windows it gets wider than 16:9.
 */
export const HERO_FRAME = {
  wide: { phone: 4 / 3, desktop: 16 / 9 },
  tall: { phone: 4 / 5, desktop: 4 / 3 },
} as const;

/** next/image `sizes`: the frame's width at each breakpoint (md is 768px). */
export const HERO_SIZES: Record<HeroShape, string> = {
  // The page minus its 64px margins.
  wide: "(min-width: 768px) calc(100vw - 128px), calc(100vw - 32px)",
  // Two thirds of that, less the 56px gap before the details column.
  tall: "(min-width: 768px) calc((100vw - 184px) * 2 / 3), calc(100vw - 32px)",
};

/**
 * Wide or tall, from the size stored at upload (API 051). A photo without a stored size
 * counts as tall: most are phone portraits, and the tall frames crop any shape gently.
 */
export function heroShape(photo: { width?: number | null; height?: number | null }): HeroShape {
  const { width, height } = photo;
  return width && height && width / height >= HERO_WIDE_RATIO ? "wide" : "tall";
}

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
