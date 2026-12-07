/**
 * Password emails sent by the old site (before the API handled passwords) linked to
 * Supabase, which sent the browser on to /reset-password with the outcome in the URL hash
 * (the implicit flow of `resetPasswordForEmail` / `generateLink`):
 *
 *   #access_token=…&expires_in=3600&refresh_token=…&token_type=bearer&type=recovery
 *   #error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid…
 *
 * This page now needs ?token_hash= or a code, so neither kind works: the page says the link
 * is from an older email and offers a new one.
 */
export interface OldEmailLink {
  /** The address in the old token, when it has one, to start the new request with. */
  email: string | null;
}

/** The old link in this URL hash, or null when the hash isn't one. */
export function readOldEmailLink(hash: string): OldEmailLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.has("access_token")) return { email: emailInToken(params.get("access_token") ?? "") };
  if (params.has("error") || params.has("error_code") || params.has("error_description")) return { email: null };
  return null;
}

/**
 * The `email` claim of a Supabase access token. Only used to fill in a form the person can
 * see and change, so the token isn't verified (and is never sent anywhere).
 */
function emailInToken(token: string): string | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const email: unknown = (JSON.parse(json) as Record<string, unknown>).email;
    return typeof email === "string" && email.includes("@") ? email : null;
  } catch {
    return null;
  }
}
