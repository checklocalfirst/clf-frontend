/**
 * The signed-in session, kept in localStorage (PLAN §3).
 *
 * Both lib/api.ts (which refreshes it on a 401) and lib/auth.tsx (which exposes it to
 * React) go through this module, so there is one place that reads and writes it and
 * one way to hear about changes.
 */

import { readTokenClaims } from "./tokenClaims";

/** "team" is staff and interns: the team side of the admin area only (lib/accountAreas.ts). */
export type AccountType = "user" | "business" | "team" | "admin";

export interface Session {
  user_id: string;
  email: string;
  accountType: AccountType;
  /**
   * Whether this person owns a business, so an admin who also owns one gets the business
   * dashboard too (lib/accountAreas.ts). Missing on sessions saved before the API sent it.
   */
  ownsBusiness?: boolean;
  access_token: string;
  /** Missing for sessions saved before the API returned refresh tokens. */
  refresh_token?: string;
  /** Unix seconds, as Supabase reports it. That's the server's clock, which a device's may not match. */
  expires_at?: number;
  /**
   * When the access token expires by this device's clock (Unix seconds): when it arrived plus
   * its lifetime. lib/api.ts times renewals with this, so a device clock that runs fast or
   * slow doesn't matter. Missing on sessions saved before it was added.
   */
  localExpiresAt?: number;
  /** When this device received the session from the API (Unix seconds, device clock). */
  receivedAt?: number;
}

export const SESSION_STORAGE_KEY = "clf_session";

/** Why the session ended, so the UI can tell "you logged out" from "your session expired". */
export type SessionEndReason = "logout" | "expired";

type Listener = (session: Session | null, reason?: SessionEndReason) => void;
const listeners = new Set<Listener>();

function hasStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function isAccountType(value: unknown): value is AccountType {
  return value === "user" || value === "business" || value === "team" || value === "admin";
}

/**
 * Builds a Session from a response that signs someone in (/auth/login, /auth/refresh, a
 * password reset, business signup), just received. Accepts the original flat shape
 * ({ access_token, user_id, email, accountType }) and the newer one that adds
 * refresh_token, expires_at, expires_in and a nested `user`. Also notes when the token
 * expires by this device's clock (`localExpiresAt`). Returns null if it can't find the basics.
 */
export function sessionFromAuthResponse(data: unknown): Session | null {
  const session = parseSession(data);
  if (!session) return null;
  const receivedAt = Math.floor(Date.now() / 1000);
  const lifetime = tokenLifetime(data as Record<string, unknown>, session);
  session.receivedAt = receivedAt;
  if (lifetime !== undefined) session.localExpiresAt = receivedAt + lifetime;
  return session;
}

/**
 * How many seconds the access token lasts: the API's `expires_in`, or (from an API that
 * doesn't send it) `expires_at` minus the token's issue time. Both of those are by the
 * server's clock, so the difference is right whatever this device's clock says.
 */
function tokenLifetime(data: Record<string, unknown>, session: Session): number | undefined {
  if (typeof data.expires_in === "number") return data.expires_in;
  const issuedAt = readTokenClaims(session.access_token)?.iat;
  if (session.expires_at === undefined || typeof issuedAt !== "number") return undefined;
  return session.expires_at - issuedAt;
}

/** Reads a Session from an auth response or from storage. Null if it can't find the basics. */
function parseSession(data: unknown): Session | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const user = (d.user && typeof d.user === "object" ? d.user : {}) as Record<string, unknown>;

  const access_token = d.access_token;
  const user_id = d.user_id ?? user.user_id ?? user.id;
  const email = d.email ?? user.email;
  const accountType = d.accountType ?? user.accountType ?? user.account_type;
  if (typeof access_token !== "string" || typeof user_id !== "string") return null;
  if (typeof email !== "string" || !isAccountType(accountType)) return null;

  const session: Session = { user_id, email, accountType, access_token };
  if (typeof d.refresh_token === "string") session.refresh_token = d.refresh_token;
  if (typeof d.expires_at === "number") session.expires_at = d.expires_at;
  // Only in storage: sessionFromAuthResponse works them out when a session arrives.
  if (typeof d.localExpiresAt === "number") session.localExpiresAt = d.localExpiresAt;
  if (typeof d.receivedAt === "number") session.receivedAt = d.receivedAt;
  // The API sends it inside `user`; prefer that over a value carried from an older session.
  const ownsBusiness = user.ownsBusiness ?? d.ownsBusiness;
  if (typeof ownsBusiness === "boolean") session.ownsBusiness = ownsBusiness;
  return session;
}

export function readSession(): Session | null {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? parseSession(JSON.parse(raw)) : null;
  } catch {
    return null; // corrupt storage counts as signed out
  }
}

export function writeSession(session: Session): void {
  if (hasStorage()) window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  listeners.forEach((listener) => listener(session));
}

export function clearSession(reason: SessionEndReason = "logout"): void {
  if (hasStorage()) window.localStorage.removeItem(SESSION_STORAGE_KEY);
  listeners.forEach((listener) => listener(null, reason));
}

/** Calls `listener` whenever this tab saves or clears the session. Returns an unsubscribe. */
export function subscribeToSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
