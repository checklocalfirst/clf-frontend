"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { getPremiumBusinesses } from "@/lib/team/premiumBusinesses";
import { useApiResource } from "@/lib/useApiResource";

interface PremiumBusinesses {
  ids: ReadonlySet<number>;
  slugs: ReadonlySet<string>;
  refresh: () => void;
}

const PremiumContext = createContext<PremiumBusinesses>({ ids: new Set(), slugs: new Set(), refresh: () => {} });

/**
 * One GET /team/premium-businesses for the whole admin area, so every page can mark Premium
 * members beside their name. If it can't load, the marks are simply left off.
 */
export function PremiumProvider({ children }: { children: ReactNode }) {
  const { data, refetch } = useApiResource(getPremiumBusinesses);
  const value = useMemo(
    () => ({ ids: new Set(data?.map(({ id }) => id)), slugs: new Set(data?.map(({ slug }) => slug)), refresh: refetch }),
    [data, refetch]
  );
  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

/** Call after changing a business's plan, so its mark appears or goes away. */
export function useRefreshPremium(): () => void {
  return useContext(PremiumContext).refresh;
}

/**
 * "★ Premium", to put right after a business name in the admin area. Nothing for Basic, or
 * outside the admin area. Green, because yellow on the listings board means "needed before
 * going live".
 */
export default function PremiumMark({ id, slug }: { id?: number | null; slug?: string }) {
  const { ids, slugs } = useContext(PremiumContext);
  if (!(id != null && ids.has(id)) && !(slug !== undefined && slugs.has(slug))) return null;
  return (
    <>
      {" "}
      <span className="ml-1 inline-block whitespace-nowrap rounded-full bg-[#2c4a34] px-2 py-[1px] align-middle font-body text-[11px] font-semibold normal-case leading-[16px] tracking-normal text-white">
        <span aria-hidden="true">★ </span>Premium
      </span>
    </>
  );
}
