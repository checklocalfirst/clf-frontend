/**
 * Password reset through the API (PLAN §10.1). The email has a link (`?token_hash=`) and
 * a code; either one works. Nothing here talks to Supabase: the API verifies and sets.
 */
import { apiFetch } from "@/lib/api";
import { normalizeEmail } from "@/lib/normalize";
import { clearDraft, readDraft, writeDraft } from "@/lib/useFormDraft";

/**
 * The email /forgot-password starts with, handed over in this tab's drafts rather than the
 * URL (an email address never goes in a URL). Set by "Send me a new link and code" and by
 * the old-email-link notice.
 */
export const FORGOT_PASSWORD_DRAFT = "forgot-password";

export function rememberEmailForNewLink(email: string | null | undefined): void {
  const normalized = email ? normalizeEmail(email) : null;
  if (normalized?.ok) writeDraft(FORGOT_PASSWORD_DRAFT, { email: normalized.value });
}

/** The handed-over email, once: it's cleared as it's read. */
export function takeEmailForNewLink(): string {
  const saved = readDraft(FORGOT_PASSWORD_DRAFT);
  clearDraft(FORGOT_PASSWORD_DRAFT);
  return typeof saved?.email === "string" ? saved.email : "";
}

/** Always succeeds (200 { sent: true }) whether or not the email has an account, so the
 * page can't be used to find out who has one. Rate-limited: 429 shows "slow down". */
export function requestPasswordReset(email: string): Promise<{ sent: boolean }> {
  return apiFetch<{ sent: boolean }>("/auth/password/forgot", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export type ResetProof = { token_hash: string } | { email: string; code: string };

/**
 * Verifies the link or code and sets the new password in one call, returning the same
 * session as POST /auth/login. 400 TOKEN_INVALID: the link or code is wrong, used or expired.
 * Only ever called when the person submits: mail scanners that open the link can't use it up.
 */
export function resetPassword(password: string, proof: ResetProof): Promise<unknown> {
  return apiFetch<unknown>("/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ password, ...proof }),
  });
}
