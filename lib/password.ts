/**
 * The password rule, checked in the browser before anything is sent. It must match the
 * API's (api/modules/auth/auth.schemas.ts): 8 or more characters, at most 72 bytes (bcrypt's
 * limit in Supabase Auth). A password reset uses up the emailed link or code before the new
 * password is saved, so a password the API or Supabase would refuse has to be caught here,
 * or the owner needs a new email. If Supabase's password settings ever get stricter
 * (character rules, leaked-password check), add them here and in the API.
 */
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD_BYTES = 72;

export const PASSWORD_MESSAGES = {
  tooShort: `Use at least ${MIN_PASSWORD} characters for your password.`, // the API's wording (auth.schemas.ts)
  tooLong: "Use a shorter password (72 characters at most).",
} as const;

/** What's wrong with this new password, or null when it's fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return PASSWORD_MESSAGES.tooShort;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return PASSWORD_MESSAGES.tooLong;
  return null;
}
