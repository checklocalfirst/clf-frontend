/**
 * Extra headers for API requests made by the website's own server (server components,
 * ISR, route handlers, the sitemap). Never part of browser code: lib/api.ts reaches this
 * file only through `#server-api-headers` (package.json "imports"), which points here
 * for React Server Components and at ./noApiHeaders.ts everywhere else, and the
 * "server-only" import below fails the build if anything imports it from client code.
 *
 * SSR_API_KEY: every visitor's server-rendered page reaches the API from Vercel's
 * addresses, so they all share one rate limit (300 requests per 15 minutes). With the same
 * key set on the API, requests carrying it skip that general limit. It's a server
 * secret: never prefix it with NEXT_PUBLIC_.
 */
import "server-only";

/** The header the API checks (API env SSR_API_KEY). */
export const SSR_KEY_HEADER = "x-clf-ssr-key";

export function serverApiHeaders(env: Readonly<Record<string, string | undefined>> = process.env): Record<string, string> {
  const key = env.SSR_API_KEY?.trim();
  return key ? { [SSR_KEY_HEADER]: key } : {};
}
