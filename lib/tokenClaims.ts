/**
 * Reads the claims in a Supabase access token (a JWT) WITHOUT checking its signature. Only
 * the API can trust a token, so use these for timing and convenience (when it was issued,
 * an email to prefill a form), never to decide what someone may do. Works in the browser
 * and on the server. Null when the token isn't a readable JWT.
 */
export function readTokenClaims(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof claims === "object" && claims !== null && !Array.isArray(claims)
      ? (claims as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
