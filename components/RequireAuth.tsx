"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth, accountHomeFor, canUseBusinessDashboard, type AccountType, type AuthUser } from "@/lib/auth";
import { loginHref } from "@/lib/safeRedirect";

/**
 * `allow` lists account types. Where business accounts are allowed, an admin who owns a
 * business is too, so they can manage their own listing (lib/accountAreas.ts).
 */
function isAllowed(user: AuthUser, allow: AccountType[]): boolean {
  if (allow.includes(user.accountType)) return true;
  return allow.includes("business") && canUseBusinessDashboard(user);
}

/**
 * Client-side route gate. Sessions live in localStorage only (no cookies), so Next's Proxy
 * can't see them; this has to run after hydration. Signed-out visitors go to /login and
 * come back here afterwards; when the session has just expired, the login page says so.
 */
export default function RequireAuth({
  allow,
  children,
}: {
  allow: AccountType[];
  children: React.ReactNode;
}) {
  const { user, loading, sessionEnded } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      // Same URL AuthProvider sends an expired session to, so whichever runs last agrees.
      router.replace(loginHref({ next: pathname + window.location.search, expired: sessionEnded === "expired" }));
      return;
    }
    if (!isAllowed(user, allow)) {
      router.replace(accountHomeFor(user.accountType));
    }
    // allow is expected to be a stable literal array at each call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, sessionEnded, pathname, router]);

  if (loading || !user || !isAllowed(user, allow)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#faf8f5]">
        <div className="w-8 h-8 border-2 border-[#dbe0d9] border-t-[#2c4a34] rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
