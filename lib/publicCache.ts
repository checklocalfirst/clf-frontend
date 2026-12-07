/**
 * How long the website's server may reuse public API reads (Next.js Data Cache), and how
 * often public pages are rebuilt (ISR). See docs/ARCHITECTURE.md, "Performance".
 *
 * One minute: most visits are served from the cache instead of asking the API (which
 * has a shared rate limit per server address), and an owner's change or an approved
 * photo shows within a minute or so. Pages that must always be fresh (dashboards, admin,
 * search) don't use this.
 */
export const PUBLIC_REVALIDATE_SECONDS = 60;

/**
 * Pass to apiFetch for a public, same-for-everyone GET made while rendering on the
 * server. Ignored in the browser.
 */
export const PUBLIC_READ = { next: { revalidate: PUBLIC_REVALIDATE_SECONDS } } satisfies RequestInit;

/** The Data Cache tag on every public read about one business (its listing, photos, offers). */
export function businessCacheTag(slug: string): string {
  return `business:${slug}`;
}

/**
 * PUBLIC_READ for a read about one business, tagged with businessCacheTag so that
 * /api/revalidate can expire it the moment the owner or an admin changes the listing
 * (lib/server/listingRevalidation.ts). Ignored in the browser.
 */
export function publicBusinessRead(slug: string) {
  return { next: { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [businessCacheTag(slug)] } } satisfies RequestInit;
}
