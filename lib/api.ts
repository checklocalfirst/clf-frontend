/**
 * The one way the website talks to the CLF API. Works from server components and from
 * the browser. See docs/ARCHITECTURE.md for the request flow.
 *
 * - Unwraps the success envelope ({ success, data }) so callers get the data itself.
 * - Turns every failure into an ApiError carrying the API's message, `code`, and
 *   per-field messages (PLAN §1), whichever error shape the API version sends.
 * - In the browser, a 401 on a signed-in request refreshes the session once and retries
 *   (PLAN §3). If that fails the session is cleared; lib/auth.tsx sends the person to
 *   /login?expired=1.
 * - File uploads (FormData bodies) can report progress with `onUploadProgress`.
 * - In the browser, after a change that shows on a public listing, it has that page
 *   rebuilt straight away, in the background (lib/listing/revalidation.ts).
 * - On the website's own server (server components, ISR, the sitemap) it adds the
 *   server's API key header when SSR_API_KEY is set, so visitors' page renders don't
 *   share one rate limit. That never happens in the browser: see lib/server/apiHeaders.ts.
 */
// Resolves to lib/server/apiHeaders.ts in React Server Components and to an empty
// version everywhere else (package.json "imports"), so the key can't reach the browser.
import { serverApiHeaders } from "#server-api-headers";
import { noteListingChanges } from "./listing/revalidation";
import {
  clearSession,
  readSession,
  sessionFromAuthResponse,
  writeSession,
  type Session,
} from "./session";

const BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

// Kept here too so existing imports keep working; lib/session.ts owns it.
export { SESSION_STORAGE_KEY } from "./session";

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export const ERROR_MESSAGES = {
  generic: "Something went wrong. Please try again.",
  validation: "Please check the highlighted fields.",
  validationUnplaced: "Please fix the problems listed below.",
  rateLimited: "Too many requests — please slow down and try again shortly.",
  network: "We couldn't reach Check Local First. Check your connection and try again.",
  sessionExpired: "Your session expired. Please log in again.",
} as const;

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never got a response (offline, DNS, CORS). */
  readonly status: number;
  /** Machine-readable reason from the API, e.g. VALIDATION_FAILED, EMAIL_TAKEN, NOT_FOUND. */
  readonly code?: string;
  /** One message per field, keyed by the field's name (dotted for nesting: hours.monday.open). */
  readonly fields: Readonly<Record<string, string>>;
  /** Messages the API sent that aren't tied to a named field (e.g. the old `body` shape). */
  readonly formErrors: readonly string[];

  constructor(
    status: number,
    message: string,
    details: { code?: string; fields?: Record<string, string>; formErrors?: string[] } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = details.code;
    this.fields = details.fields ?? {};
    this.formErrors = details.formErrors ?? [];
  }

  get hasFieldErrors(): boolean {
    return Object.keys(this.fields).length > 0;
  }

  /** A validation error raised in the browser, shaped exactly like the API's. */
  static validation(fields: Record<string, string>, message: string = ERROR_MESSAGES.validation) {
    return new ApiError(400, message, { code: "VALIDATION_FAILED", fields });
  }
}

/* ── Error parsing ────────────────────────────────────────────────────── */

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Older API versions validated { body, params, query } as one object, so their field
// errors arrived under these keys instead of under the field's own name.
const REQUEST_PARTS = new Set(["body", "params", "query"]);

function firstMessage(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.find((v): v is string => typeof v === "string");
  return undefined;
}

/** Flattens { a: { b: ["msg"] } } into { "a.b": "msg" }, skipping the old request-part level. */
function collectFields(
  source: JsonRecord,
  prefix: string,
  fields: Record<string, string>,
  formErrors: string[]
): void {
  for (const [rawKey, value] of Object.entries(source)) {
    const isPart = prefix === "" && REQUEST_PARTS.has(rawKey);
    const key = isPart ? "" : prefix ? `${prefix}.${rawKey}` : rawKey;
    if (isRecord(value)) {
      collectFields(value, key, fields, formErrors);
      continue;
    }
    const message = firstMessage(value);
    if (!message) continue;
    if (isPart) {
      // zod's flatten() on { body, ... } leaves bare messages with no field names.
      formErrors.push(...(Array.isArray(value) ? value.filter((v) => typeof v === "string") : [message]));
    } else {
      fields[key.replace(/^(body|params|query)\./, "")] = message;
    }
  }
}

/**
 * Builds an ApiError from a failed response. Reads `fields` (current contract), falling
 * back to `details.fieldErrors` (sent for one release for older websites), and copes with
 * the old shape where everything was nested under `body`.
 */
export function parseApiError(status: number, body: unknown): ApiError {
  const b = isRecord(body) ? body : {};
  const code = typeof b.code === "string" ? b.code : undefined;

  // A plain 429 gets one friendly "slow down". One that names a field is a specific limit
  // with its own advice (e.g. too many wrong reset codes: "Request a new code"), so it keeps
  // the API's message and field like any other error.
  if (status === 429 && !isRecord(b.fields)) {
    return new ApiError(429, ERROR_MESSAGES.rateLimited, { code: code ?? "RATE_LIMITED" });
  }

  const fields: Record<string, string> = {};
  const formErrors: string[] = [];
  const details = isRecord(b.details) ? b.details : {};
  if (isRecord(b.fields)) {
    collectFields(b.fields, "", fields, formErrors);
  } else if (isRecord(details.fieldErrors)) {
    collectFields(details.fieldErrors, "", fields, formErrors);
  }
  if (Array.isArray(details.formErrors)) {
    formErrors.push(...details.formErrors.filter((m): m is string => typeof m === "string"));
  }

  const serverMessage =
    (typeof b.error === "string" && b.error.trim()) ||
    (typeof b.message === "string" && b.message.trim()) ||
    "";
  let message = serverMessage || ERROR_MESSAGES.generic;
  // The old API's summary was just "Validation failed", which doesn't say what to do.
  if (!serverMessage || /^validation failed\.?$/i.test(serverMessage)) {
    if (Object.keys(fields).length > 0) message = ERROR_MESSAGES.validation;
    else if (formErrors.length > 0) message = ERROR_MESSAGES.validationUnplaced;
  }

  return new ApiError(status, message, { code, fields, formErrors });
}

/* ── Session refresh ──────────────────────────────────────────────────── */

/**
 * How a refresh went: the new access token, or null. When it's null, `refused` says why:
 * true when the API turned the refresh token down (the session is over), false when the
 * API couldn't be asked or gave no usable answer (offline, a server error).
 */
interface RefreshResult {
  token: string | null;
  refused: boolean;
}

const NOT_RENEWED: RefreshResult = { token: null, refused: false };

// One refresh at a time: if several requests hit a 401 together they share it.
let refreshInFlight: Promise<RefreshResult> | null = null;

async function requestRefresh(current: Session): Promise<RefreshResult> {
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    // 401 (expired or revoked) or 400 (missing): this refresh token will never work.
    if (!res.ok) return { token: null, refused: res.status === 400 || res.status === 401 };
    const body: unknown = await res.json().catch(() => null);
    const data = isRecord(body) && "data" in body ? body.data : body;
    // Identity doesn't change on refresh, so fill it from the current session if absent.
    const next = sessionFromAuthResponse({
      user_id: current.user_id,
      email: current.email,
      accountType: current.accountType,
      ownsBusiness: current.ownsBusiness,
      ...(isRecord(data) ? data : {}),
    });
    if (!next) return NOT_RENEWED;
    writeSession(next);
    return { token: next.access_token, refused: false };
  } catch {
    return NOT_RENEWED;
  }
}

/** Renew this long before the access token expires, so it doesn't run out on the way. */
const REFRESH_AHEAD_SECONDS = 30;

/** A session this new is never renewed early, whatever the clocks say (a backstop against loops). */
const MIN_SESSION_AGE_SECONDS = 60;

/**
 * Whether to renew the session before sending: the token is the stored session's, and that
 * session has expired or is about to. Waiting for the API's 401 left an error in the browser
 * console and repeated the request on every renewal (about hourly).
 *
 * The expiry is by this device's clock (`localExpiresAt`), not the server's `expires_at`:
 * with a device clock an hour fast, every new token looked expired, and each renewal set
 * off the next. Sessions saved before `localExpiresAt` existed use `expires_at` until
 * their first renewal. The 401 path in apiFetch stays as the fallback: for sessions with
 * neither, and for a token revoked early.
 */
function isDueForRefresh(token: string): boolean {
  if (typeof window === "undefined") return false;
  const current = readSession();
  if (!current || current.access_token !== token) return false;
  const now = Date.now() / 1000;
  if (current.receivedAt !== undefined && now - current.receivedAt < MIN_SESSION_AGE_SECONDS) return false;
  const expiresAt = current.localExpiresAt ?? current.expires_at;
  return expiresAt !== undefined && expiresAt - now <= REFRESH_AHEAD_SECONDS;
}

/** A fresh access token to retry with, or null (and why) if the session can't be renewed. */
async function refreshAccessToken(staleToken: string): Promise<RefreshResult> {
  const current = readSession();
  if (!current) return NOT_RENEWED;
  // Another request already refreshed it; just retry with the newer token.
  if (current.access_token !== staleToken) return { token: current.access_token, refused: false };
  if (!current.refresh_token) return NOT_RENEWED;
  refreshInFlight ??= requestRefresh(current).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/* ── Fetch ────────────────────────────────────────────────────────────── */

export type ApiFetchOptions = RequestInit & {
  token?: string;
  /**
   * Called with upload progress from 0 to 1 while a FormData body is sent (file uploads).
   * Browser only; ignored elsewhere. Errors, the envelope and session refresh work as usual.
   */
  onUploadProgress?: (fraction: number) => void;
};

type ProgressCallback = (fraction: number) => void;

// Statuses whose Response must have a null body (the Response constructor throws otherwise).
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

/**
 * fetch() can't report upload progress, so an upload that asks for it goes through
 * XMLHttpRequest instead. The result is wrapped in a normal Response so everything after
 * this (error parsing, the envelope, the 401 refresh) is shared with fetch().
 */
function sendWithProgress(
  url: string,
  init: RequestInit,
  headers: Headers,
  body: FormData,
  onProgress: ProgressCallback
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(init.method ?? "POST", url);
    headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => {
      const text = NULL_BODY_STATUSES.has(xhr.status) ? null : xhr.responseText;
      resolve(new Response(text, { status: xhr.status, statusText: xhr.statusText }));
    };
    // Same shapes fetch() rejects with, so send() handles both transports alike.
    xhr.onerror = () => reject(new TypeError("Network request failed"));
    xhr.onabort = () => reject(new DOMException("The upload was cancelled.", "AbortError"));
    init.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

async function send(
  path: string,
  init: RequestInit,
  token: string | undefined,
  onUploadProgress?: ProgressCallback
): Promise<Response> {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(serverApiHeaders())) headers.set(name, value);
  // FormData bodies need the browser to set its own multipart boundary.
  const formData = typeof FormData !== "undefined" && init.body instanceof FormData ? init.body : null;
  if (!formData && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const url = `${BASE_URL}${path}`;
  try {
    if (formData && onUploadProgress && typeof XMLHttpRequest !== "undefined") {
      return await sendWithProgress(url, init, headers, formData, onUploadProgress);
    }
    return await fetch(url, { ...init, headers });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    throw new ApiError(0, ERROR_MESSAGES.network, { code: "NETWORK_ERROR" });
  }
}

async function readBody<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw parseApiError(res.status, body);

  // Success envelope: { success, data }, { success, data, pagination }, or { success, message }
  if (isRecord(body) && "data" in body) {
    if ("pagination" in body) {
      // Keep any extra top-level fields alongside the page (e.g. /search's `fallback`).
      const page = { ...body };
      delete page.success;
      return page as T;
    }
    return body.data as T;
  }
  return body as T;
}

export async function apiFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { res, init, token } = await request(path, options);
  return settle<T>(res, path, init, token);
}

/** Like apiFetch, for the few addresses that answer with a file instead of JSON. */
export async function apiFetchFile(path: string, options: ApiFetchOptions = {}): Promise<Blob> {
  const { res } = await request(path, options);
  if (!res.ok) throw parseApiError(res.status, await res.json().catch(() => ({})));
  return res.blob();
}

/** Sends a request, renewing the session when it has run out. `token` is the one that was used last. */
async function request(path: string, options: ApiFetchOptions): Promise<{ res: Response; init: RequestInit; token: string | undefined }> {
  const { token: givenToken, onUploadProgress, ...init } = options;
  // Renewed first when due, sharing the one refresh in flight. (Otherwise the request goes
  // out straight away, without waiting a tick.)
  const token = givenToken && isDueForRefresh(givenToken) ? await renewBeforeSending(givenToken) : givenToken;
  const res = await send(path, init, token, onUploadProgress);

  // Only a request that carried a token can have an expired session. An anonymous 401
  // (e.g. a wrong password on /auth/login) is just an error for the calling page.
  if (res.status === 401 && token && typeof window !== "undefined") {
    const { token: freshToken } = await refreshAccessToken(token);
    const retry = freshToken ? await send(path, init, freshToken, onUploadProgress) : null;
    // Refresh failed, or the new token was refused too: the session is over. Only clear
    // one that still exists (not one the person just logged out of).
    if ((!retry || retry.status === 401) && readSession()) clearSession("expired");
    if (retry) return { res: retry, init, token: freshToken ?? undefined };
  }
  return { res, init, token };
}

/**
 * Renews a session that is due, before the request goes. If the API refuses the refresh
 * token, the session is over: end it now (AuthProvider sends the person to
 * /login?expired=1) rather than send a request that can only get a 401 and then try the
 * dead refresh token again. If the API couldn't be asked, send with the current token; the
 * 401 path in apiFetch is the fallback.
 */
async function renewBeforeSending(token: string): Promise<string> {
  const renewed = await refreshAccessToken(token);
  if (!renewed.refused) return renewed.token ?? token;
  // Another tab may have renewed the session meanwhile (they share localStorage).
  const current = readSession();
  if (current && current.access_token !== token) return current.access_token;
  if (current) clearSession("expired");
  throw new ApiError(401, ERROR_MESSAGES.sessionExpired, { code: "UNAUTHENTICATED" });
}

/** The answer's data; after a successful write, also rebuilds any public listing it changed. */
async function settle<T>(res: Response, path: string, init: RequestInit, token: string | undefined): Promise<T> {
  const data = await readBody<T>(res);
  noteListingChanges(path, init, data, token);
  return data;
}
