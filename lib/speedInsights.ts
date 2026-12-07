/**
 * Vercel Speed Insights reports each page's load timings along with the page's URL.
 * Drop the query string and #fragment before it is sent:
 * - Some links carry sign-in secrets there. Old Supabase password-reset links put
 *   access and refresh tokens in the #fragment (see app/reset-password/oldLink.ts).
 * - Search terms are what visitors typed; timings don't need them. Speed Insights
 *   groups pages by route (e.g. /businesses/[slug]), which it sends separately.
 */
export function withoutQueryOrHash<T extends { url: string }>(event: T): T {
  const cut = event.url.search(/[?#]/);
  return cut === -1 ? event : { ...event, url: event.url.slice(0, cut) };
}
