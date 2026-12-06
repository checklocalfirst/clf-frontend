"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError, ERROR_MESSAGES } from "./api";
import {
  SESSION_STORAGE_KEY,
  clearSession,
  readSession,
  sessionFromAuthResponse,
  subscribeToSession,
  writeSession,
  type AccountType,
  type Session,
} from "./session";

export type { AccountType } from "./session";

/** The signed-in person. Same object as the stored session (see lib/session.ts). */
export type AuthUser = Session;

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate from localStorage on mount. This has to be an effect — localStorage
  // doesn't exist during SSR, so the read can't happen during render.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only rehydration, not derivable during render
    setUser(readSession());
    setLoading(false);
  }, []);

  // Follow every change to the session: a login, a token refreshed by apiFetch, a logout,
  // or an expiry. Another tab's changes arrive as "storage" events.
  useEffect(() => {
    const unsubscribe = subscribeToSession((session, reason) => {
      setUser(session);
      if (reason === "expired" && !window.location.pathname.startsWith("/login")) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        router.replace(`/login?expired=1&next=${next}`);
      }
    });
    function onStorage(e: StorageEvent) {
      if (e.key === SESSION_STORAGE_KEY) setUser(readSession());
    }
    window.addEventListener("storage", onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, [router]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const data = await apiFetch<unknown>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const session = sessionFromAuthResponse(data);
    if (!session) throw new ApiError(500, ERROR_MESSAGES.generic);
    writeSession(session);
    return session;
  }, []);

  const logout = useCallback(async () => {
    const token = readSession()?.access_token;
    clearSession("logout");
    if (token) {
      await apiFetch("/auth/logout", { method: "POST", token }).catch(() => {
        // Session already gone server-side — safe to ignore
      });
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

// Convenience: returns just the token string (or undefined) for passing to apiFetch
export function useToken(): string | undefined {
  return useAuth().user?.access_token;
}

// Single source of truth for "where does this account type's dashboard live"
export function accountHomeFor(accountType: AccountType): string {
  if (accountType === "business") return "/dashboard";
  if (accountType === "admin") return "/admin";
  return "/account";
}
