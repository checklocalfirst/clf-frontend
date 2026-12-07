/**
 * Input normalisers (PLAN §2). The API is the authority and runs the same rules;
 * these mirror them so people get instant feedback and so the website sends values
 * the API accepts. Keep the rules and messages in step with the backend's normalisers
 * (both sides are unit-tested with the same cases).
 *
 * Every normaliser takes raw user input and returns either the cleaned value or a
 * plain-English message that tells the person what to do.
 */

export type NormalizeResult<T = string> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export type Normalizer = (raw: string) => NormalizeResult;

const ok = <T>(value: T): NormalizeResult<T> => ({ ok: true, value });
const fail = (error: string): NormalizeResult<never> => ({ ok: false, error });

export const MESSAGES = {
  phone: "Enter a 10-digit US phone number, like (775) 555-0142.",
  // Word for word the API's message (api/lib/fields.ts), so client and server say the same.
  email: "Enter a valid email address, like name@example.com.",
  state: "Enter a US state, like NV or Nevada.",
  zip: "Enter a 5-digit ZIP code, like 89501.",
  url: "Enter a web address, like example.com.",
  instagram: "Enter your Instagram handle (like @yourshop) or profile link.",
  facebook: "Enter your Facebook page name or a link to your page.",
} as const;

/* ── Phone ─────────────────────────────────────────────────────────────── */

/** Strips formatting; drops a leading US country code; must leave exactly 10 digits. */
export function normalizePhone(raw: string): NormalizeResult {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  return digits.length === 10 ? ok(digits) : fail(MESSAGES.phone);
}

/** Display form of a stored 10-digit phone: (775) 555-0142. Anything else is returned as-is. */
export function formatPhone(value: string): string {
  const result = normalizePhone(value);
  if (!result.ok) return value;
  const d = result.value;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** For phone inputs: same check as normalizePhone, but returns the friendly display format. */
export function normalizePhoneForDisplay(raw: string): NormalizeResult {
  const result = normalizePhone(raw);
  return result.ok ? ok(formatPhone(result.value)) : result;
}

/* ── Email ─────────────────────────────────────────────────────────────── */

// Same pattern as zod 4's z.email(), which the API uses, so anything we accept it accepts.
const EMAIL_RE =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function normalizeEmail(raw: string): NormalizeResult {
  const value = raw.trim().toLowerCase();
  return EMAIL_RE.test(value) ? ok(value) : fail(MESSAGES.email);
}

/* ── State ─────────────────────────────────────────────────────────────── */

/** USPS codes for the 50 states and DC, keyed by full name in lower case. */
export const US_STATES: Readonly<Record<string, string>> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", "district of columbia": "DC",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
};

const STATE_CODES = new Set(Object.values(US_STATES));

export function normalizeState(raw: string): NormalizeResult {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const code = cleaned.toUpperCase();
  if (STATE_CODES.has(code)) return ok(code);
  const byName = US_STATES[cleaned.toLowerCase()];
  return byName ? ok(byName) : fail(MESSAGES.state);
}

/* ── ZIP ───────────────────────────────────────────────────────────────── */

/** Accepts 89501, 89501-1234 or 895011234; keeps the first five digits. */
export function normalizeZip(raw: string): NormalizeResult {
  const match = /^(\d{5})(?:-?\d{4})?$/.exec(raw.trim());
  return match ? ok(match[1]) : fail(MESSAGES.zip);
}

/* ── Website / Yelp ───────────────────────────────────────────────────── */

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

function parseHttpUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(HAS_SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // A real public site has a dotted host ("example.com"), not "localhost" or "foo".
    const host = url.hostname;
    if (!host.includes(".") || host.startsWith(".") || host.endsWith(".")) return null;
    return url;
  } catch {
    return null;
  }
}

/** Adds https:// when there's no scheme; must be http(s) with a dotted host. */
export function normalizeUrl(raw: string): NormalizeResult {
  const trimmed = raw.trim();
  if (!parseHttpUrl(trimmed)) return fail(MESSAGES.url);
  return ok(HAS_SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`);
}

/* ── Instagram / Facebook ─────────────────────────────────────────────── */

function isHost(url: URL, domain: string): boolean {
  const host = url.hostname.toLowerCase();
  return host === domain || host.endsWith(`.${domain}`);
}

/** Treats input as a link only when it looks like one (has a scheme, a "/", or the site's domain). */
function looksLikeLink(value: string, domain: string): boolean {
  return HAS_SCHEME.test(value) || value.includes("/") || value.toLowerCase().includes(domain);
}

// Instagram usernames: letters, numbers, periods and underscores, up to 30 characters.
const INSTAGRAM_HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** Accepts @handle, handle, or a profile link; returns https://www.instagram.com/<handle>. */
export function normalizeInstagram(raw: string): NormalizeResult {
  const value = raw.trim();
  let handle = value.replace(/^@/, "");
  if (looksLikeLink(value, "instagram.com")) {
    const url = parseHttpUrl(value);
    if (!url || !isHost(url, "instagram.com")) return fail(MESSAGES.instagram);
    handle = url.pathname.split("/").filter(Boolean)[0] ?? "";
  }
  return INSTAGRAM_HANDLE.test(handle)
    ? ok(`https://www.instagram.com/${handle}`)
    : fail(MESSAGES.instagram);
}

const FACEBOOK_NAME = /^[A-Za-z0-9.\-_]+$/;

/**
 * Accepts @name, name, or any facebook.com link; returns https://www.facebook.com/<path>.
 * Links keep their whole path and query, because some pages only have addresses like
 * profile.php?id=123 or pages/Name/123.
 */
export function normalizeFacebook(raw: string): NormalizeResult {
  const value = raw.trim();
  if (looksLikeLink(value, "facebook.com") || looksLikeLink(value, "fb.com")) {
    const url = parseHttpUrl(value);
    if (!url || !(isHost(url, "facebook.com") || isHost(url, "fb.com"))) {
      return fail(MESSAGES.facebook);
    }
    const path = url.pathname.replace(/^\/+|\/+$/g, "");
    if (!path) return fail(MESSAGES.facebook);
    return ok(`https://www.facebook.com/${path}${url.search}`);
  }
  const name = value.replace(/^@/, "");
  return FACEBOOK_NAME.test(name) ? ok(`https://www.facebook.com/${name}`) : fail(MESSAGES.facebook);
}

/* ── Optional fields ──────────────────────────────────────────────────── */

/** Optional fields: a blank value becomes null, which tells the API to clear it. */
export function emptyToNull(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

/* ── Applying rules to a whole form ───────────────────────────────────── */

/** The rules a form field can use, by name, so forms can declare them as data. */
export const NORMALIZERS = {
  phone: normalizePhone,
  email: normalizeEmail,
  state: normalizeState,
  zip: normalizeZip,
  url: normalizeUrl,
  instagram: normalizeInstagram,
  facebook: normalizeFacebook,
} satisfies Record<string, Normalizer>;

export type NormalizerName = keyof typeof NORMALIZERS;

export interface FieldRule {
  rule: NormalizerName;
  /** Blank is allowed and the field is left out of the result. Default false. */
  optional?: boolean;
  /**
   * With `optional`: a blank field is sent as "" instead of being left out, so the API
   * clears the stored value. For edit forms, where leaving it out would keep the old one
   * (the account page's phone used to). Default false.
   */
  clearWhenBlank?: boolean;
}

export type FieldRules<K extends string> = Partial<Record<K, NormalizerName | FieldRule>>;

/**
 * Normalises the listed fields of `values` (other fields pass through untouched).
 * Returns the cleaned values plus a message per field that failed, keyed like the API's
 * `fields`, so a caller can throw them as a validation error before any request is sent.
 * Optional blank fields are removed from the result, matching how the forms have always
 * omitted them rather than sending "", unless the rule says `clearWhenBlank`.
 */
export function normalizeFields<T extends object>(
  values: T,
  rules: FieldRules<Extract<keyof T, string>>
): { values: T; fields: Record<string, string> } {
  const input = values as Record<string, unknown>;
  const out: Record<string, unknown> = { ...input };
  const fields: Record<string, string> = {};
  for (const [key, spec] of Object.entries(rules) as [string, NormalizerName | FieldRule][]) {
    const { rule, optional = false, clearWhenBlank = false } = typeof spec === "string" ? { rule: spec } : spec;
    const raw = input[key];
    const text = typeof raw === "string" ? raw : raw == null ? "" : String(raw);
    if (text.trim() === "") {
      if (optional && clearWhenBlank) out[key] = "";
      else if (optional) delete out[key];
      continue; // required-but-blank is left for the API (or the form) to report
    }
    const result = NORMALIZERS[rule](text);
    if (result.ok) out[key] = result.value;
    else fields[key] = result.error;
  }
  return { values: out as T, fields };
}
