/**
 * The signed-in session, kept in localStorage (PLAN §3).
 *
 * Both lib/api.ts (which refreshes it on a 401) and lib/auth.tsx (which exposes it to
 * React) go through this module, so there is one place that reads and writes it and
 * one way to hear about changes.
 */

export type AccountType = "user" | "business" | "admin";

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
  /** Unix seconds, as Supabase reports it. */
  expires_at?: number;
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
  return value === "user" || value === "business" || value === "admin";
}

/**
 * Builds a Session from an /auth/login or /auth/refresh response. Accepts the original
 * flat shape ({ access_token, user_id, email, accountType }) and the newer one that adds
 * refresh_token, expires_at and a nested `user`. Returns null if it can't find the basics.
 */
export function sessionFromAuthResponse(data: unknown): Session | null {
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
  // The API sends it inside `user`; prefer that over a value carried from an older session.
  const ownsBusiness = user.ownsBusiness ?? d.ownsBusiness;
  if (typeof ownsBusiness === "boolean") session.ownsBusiness = ownsBusiness;
  return session;
}

export function readSession(): Session | null {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? sessionFromAuthResponse(JSON.parse(raw)) : null;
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
