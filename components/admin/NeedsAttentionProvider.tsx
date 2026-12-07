"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  adminNavCounts,
  getNeedsAttention,
  onAdminCountsChanged,
  type AdminNavCounts,
  type NeedsAttention,
} from "@/lib/admin/needsAttention";
import { useApiResource } from "@/lib/useApiResource";

type NeedsAttentionResource = ReturnType<typeof useApiResource<NeedsAttention>>;

const NeedsAttentionContext = createContext<NeedsAttentionResource | null>(null);

/**
 * One GET /admin/needs-attention for the whole admin area. The nav badges and the
 * Needs attention page both read it, so opening that page doesn't fetch it a second
 * time. It's fetched again only when notifyAdminCountsChanged() says something changed
 * (a review saved, an email sent), or when a page calls `refetch`.
 */
export function NeedsAttentionProvider({ children }: { children: ReactNode }) {
  const resource = useApiResource(getNeedsAttention);
  const { refetch } = resource;
  useEffect(() => onAdminCountsChanged(refetch), [refetch]);
  return <NeedsAttentionContext.Provider value={resource}>{children}</NeedsAttentionContext.Provider>;
}

/** The shared needs-attention data: `{ data, loading, error, refetch }`. Inside NeedsAttentionProvider only. */
export function useNeedsAttention(): NeedsAttentionResource {
  const resource = useContext(NeedsAttentionContext);
  if (!resource) throw new Error("useNeedsAttention must be used inside <NeedsAttentionProvider> (the admin shell).");
  return resource;
}

/**
 * Counts for the admin nav. If the request fails the badges are simply left off: they're
 * a convenience, and the Needs attention page shows the error.
 */
export function useAdminNavCounts(): AdminNavCounts {
  return adminNavCounts(useNeedsAttention().data);
}
