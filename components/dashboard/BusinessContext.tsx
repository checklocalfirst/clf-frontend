"use client";

import { createContext, useCallback, useContext, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import SupportLink from "@/components/listing/SupportLink";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business-dashboard";
import type { Business } from "@/lib/directory";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import { useApiResource } from "@/lib/useApiResource";
import { rememberOwnListing } from "@/lib/visitSource";
import EmptyState from "./EmptyState";

interface BusinessContextValue {
  business: Business;
  refetch: () => void;
  setBusiness: (b: Business) => void;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function useBusiness(): BusinessContextValue {
  const ctx = useContext(BusinessContext);
  if (!ctx) throw new Error("useBusiness must be used inside <BusinessProvider>");
  return ctx;
}

/**
 * True for something shaped like a business. Some mutation routes answer
 * `{ success, message }` with no data; putting that in context once blanked the dashboard
 * (no name, `/businesses/undefined/...` requests) after an upgrade.
 */
export function isBusinessRecord(value: unknown): value is Business {
  if (typeof value !== "object" || value === null) return false;
  const { id, slug, name } = value as Partial<Business>;
  return typeof id === "number" && typeof slug === "string" && slug !== "" && typeof name === "string";
}

/** GET /businesses/me, or null when this account has no business yet (the API's 404). */
async function getMyBusinessOrNone(token: string): Promise<Business | null> {
  try {
    return await getMyBusiness(token);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

const primaryCls =
  "bg-[#2c4a34] text-white font-display font-bold text-[13px] uppercase px-5 py-3 rounded-[8px] hover:bg-[#253022] transition-colors";
const secondaryCls =
  "border border-[#dbe0d9] text-[#423926] font-display font-bold text-[13px] uppercase px-5 py-3 rounded-[8px] hover:border-[#b7a78c] transition-colors";

/** Fetches GET /businesses/me once and exposes it via context. A failed load offers a
 * retry; an account with no business (a 404) gets a way forward instead of a dead end.
 *
 * Once the business has loaded, the dashboard stays on screen while it's fetched again
 * (refetch() after a save): swapping it for a spinner would unmount every page under it,
 * losing uploads in progress, the keyword queue, unsaved text and open dialogs. */
export function BusinessProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { logout } = useAuth();
  const { data: business, loading, error, refetch, setData } = useApiResource<Business | null>(getMyBusinessOrNone);

  // So their own visits to their listing don't count in their Analytics.
  const slug = business?.slug;
  useEffect(() => {
    if (slug) rememberOwnListing(slug);
  }, [slug]);

  // Only a business ever goes into context; anything else reloads it from the API instead.
  const setBusiness = useCallback(
    (next: Business) => {
      if (isBusinessRecord(next)) setData(next);
      else refetch();
    },
    [setData, refetch]
  );

  if (loading && !business) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#faf8f5]" role="status">
        <div className="w-8 h-8 border-2 border-[#dbe0d9] border-t-[#2c4a34] rounded-full animate-spin" />
        <span className="sr-only">Loading your business…</span>
      </div>
    );
  }

  // A failed refetch keeps the business already on screen.
  if (error && !business) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#faf8f5] px-4 py-16">
        <EmptyState
          title="We couldn't load your business"
          message={error}
          action={
            <button type="button" onClick={refetch} className={primaryCls}>
              Try again
            </button>
          }
        />
      </div>
    );
  }

  if (!business) {
    // Business signup creates the account and the business together, so this is an
    // older or mistaken account. There's no self-serve way to attach a business to it.
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#faf8f5] px-4 py-16">
        <EmptyState
          title="No business on this account yet"
          message="Email our team and we'll connect your business to this account. Or log out and sign up your business with a different email."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <SupportLink subject="Connect my business to my account" className={primaryCls}>
                Email our team
              </SupportLink>
              <button
                type="button"
                className={secondaryCls}
                onClick={async () => {
                  await logout();
                  router.push(BUSINESS_SIGNUP_HREF);
                }}
              >
                Log out and sign up
              </button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <BusinessContext.Provider value={{ business, refetch, setBusiness }}>
      {children}
    </BusinessContext.Provider>
  );
}
