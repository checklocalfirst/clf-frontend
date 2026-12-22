// Vercel injects VERCEL_PROJECT_PRODUCTION_URL automatically — no manual config needed
// on Vercel. Set NEXT_PUBLIC_SITE_URL to override (e.g. once a custom domain is live).
export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000")
  );
}

/**
 * The site-wide social preview image (app/opengraph-image.tsx; keep in step with its `size`
 * and `alt`). A page that sets its own `openGraph` loses the inherited image, so it adds
 * this one when it has no picture of its own.
 */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Check Local First — Reno's Local Business Directory",
} as const;

/** Check Local First on Instagram (home page "Follow the community", phone footer). */
export const INSTAGRAM_URL = "https://www.instagram.com/checklocalfirstreno/";

/**
 * Main photos from live listings, shown as squares under "Follow the community" on the
 * home page: all four across on a computer, the first three on a phone. Copies live in
 * /public so an owner swapping their listing photo doesn't change or break the home page.
 * `position` is the CSS object-position for the square crop.
 */
export const FOLLOW_PHOTOS: readonly { src: string; position: string }[] = [
  { src: "/little-lupine-bakery.jpg", position: "50% 50%" },
  { src: "/segara-coffee.jpg", position: "50% 55%" },
  { src: "/mane-collective.jpg", position: "50% 35%" },
  { src: "/capone-and-co-scent.jpg", position: "80% 50%" },
];
