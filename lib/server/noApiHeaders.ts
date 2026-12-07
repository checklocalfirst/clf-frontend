/**
 * What `#server-api-headers` resolves to outside React Server Components: the browser,
 * client components rendered on the server, and tests. No extra headers, and no access
 * to server secrets. The real version is ./apiHeaders.ts; see there for why.
 */
export function serverApiHeaders(): Record<string, string> {
  return {};
}
