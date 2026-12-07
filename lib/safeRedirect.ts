/**
 * Only lets `?next=` send people to a page on this site. Without this, a link like
 * /login?next=https://evil.example could bounce a freshly signed-in visitor to another
 * site that looks like ours (an "open redirect").
 *
 * Allowed: a path that starts with a single "/" (with optional query and hash).
 * Rejected: other origins ("//evil.example", "https://…", "javascript:…"), backslashes
 * (browsers treat "/\evil.example" like "//evil.example"), control characters, and
 * anything that doesn't start with "/".
 *
 * The answer is the path after the URL parser has tidied it up, and that is checked too:
 * dot segments collapse, so "/.//evil.example", "/..//evil.example" and
 * "/%2e%2e//evil.example" all come out as "//evil.example", which the router would treat
 * as another site.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !isSiteRelativePath(next)) return null;
  // Browsers strip tabs and newlines from URLs, which can turn "/\t/evil" into "//evil".
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;
  try {
    const url = new URL(next, PARSE_BASE);
    if (url.origin !== PARSE_BASE) return null;
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Check what we hand to the router, not just what came in (see above).
    if (!isSiteRelativePath(path) || new URL(path, PARSE_BASE).origin !== PARSE_BASE) return null;
    return path;
  } catch {
    return null;
  }
}

/** Where to send someone who has to sign in first, so they come back to `next` afterwards. */
export function loginHref({ next, expired = false }: { next?: string | null; expired?: boolean } = {}): string {
  const params = new URLSearchParams();
  // "Your session expired" on the login page; see app/login/page.tsx.
  if (expired) params.set("expired", "1");
  const path = safeNextPath(next);
  if (path) params.set("next", path);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}

// A dummy origin to resolve paths against; never fetched.
const PARSE_BASE = "https://clf.invalid";

/** Starts with exactly one "/" and has no backslash (which browsers read as "/"). */
function isSiteRelativePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
}
