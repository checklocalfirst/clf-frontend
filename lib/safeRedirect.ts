/**
 * Only lets `?next=` send people to a page on this site. Without this, a link like
 * /login?next=https://evil.example could bounce a freshly signed-in visitor to another
 * site that looks like ours (an "open redirect").
 *
 * Allowed: a path that starts with a single "/" (with optional query and hash).
 * Rejected: other origins ("//evil.example", "https://…", "javascript:…"), backslashes
 * (browsers treat "/\evil.example" like "//evil.example"), control characters, and
 * anything that doesn't start with "/".
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  if (next.includes("\\")) return null;
  // Browsers strip tabs and newlines from URLs, which can turn "/\t/evil" into "//evil".
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;
  // Belt and braces: resolve it against a dummy origin and check it stayed there.
  try {
    const base = "https://clf.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
