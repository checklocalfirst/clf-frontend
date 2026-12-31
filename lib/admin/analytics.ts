import { apiFetch } from "../api";
import type { AnalyticsEventType, AnalyticsSeries } from "../business-dashboard";

export function getAdminBusinessAnalytics(
  token: string,
  businessId: number,
  from?: string,
  to?: string
): Promise<AnalyticsSeries> {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const qs = params.toString();
  return apiFetch<AnalyticsSeries>(`/admin/businesses/${businessId}/analytics${qs ? `?${qs}` : ""}`, {
    token,
  });
}

export interface AdminAnalyticsOverview {
  totalsByType: Partial<Record<AnalyticsEventType, number>>;
  topBusinesses: { business: { name: string; slug: string }; total: number }[];
  /** Every live business. Missing from older APIs. */
  listings?: ListingActivity[];
}

/** One live listing's last 30 days. `clicks` is everything shoppers did besides looking. */
export interface ListingActivity {
  id: number;
  name: string;
  slug: string;
  views: number;
  clicks: number;
  live_since: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Enough looks that someone should have clicked by now. */
const PLENTY_OF_VIEWS = 20;

/** Days it could be seen in the last 30: fewer for a listing that went live since. */
export function daysSeen({ live_since }: Pick<ListingActivity, "live_since">, now: number): number {
  if (!live_since) return 30;
  return Math.min(30, Math.max(1, Math.round((now - Date.parse(live_since)) / DAY_MS)));
}

/** The listings shoppers see least, for the time they've been live. Less than a week is too new to say. */
export function needBoost(listings: readonly ListingActivity[], now: number): ListingActivity[] {
  const perDay = (listing: ListingActivity) => listing.views / daysSeen(listing, now);
  return listings.filter((listing) => daysSeen(listing, now) >= 7).sort((a, b) => perDay(a) - perDay(b) || a.name.localeCompare(b.name));
}

/** Listings people look at without clicking anything, most looked at first. */
export function looksNoClicks(listings: readonly ListingActivity[]): ListingActivity[] {
  return listings.filter(({ views, clicks }) => views >= PLENTY_OF_VIEWS && clicks === 0).sort((a, b) => b.views - a.views);
}

export function getAdminAnalyticsOverview(token: string): Promise<AdminAnalyticsOverview> {
  return apiFetch<AdminAnalyticsOverview>("/admin/analytics", { token });
}
