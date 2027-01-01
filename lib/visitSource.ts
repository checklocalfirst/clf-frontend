/**
 * What the owners' Analytics page needs to know about a visit to a listing: the kind of place
 * the shopper came from ("How people found you"), and whether it's a shopper at all. Only the
 * kind is ever sent, never an address or anything about the person.
 */
import { readSession } from "./session";

export const VIEW_SOURCES = ["search", "category", "home", "listing", "site", "web_search", "social", "other_site", "direct"] as const;
export type ViewSource = (typeof VIEW_SOURCES)[number];

const WEB_SEARCH = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|brave|startpage)\.[a-z.]+$/;
const SOCIAL = /(^|\.)(instagram|facebook|threads|tiktok|pinterest|reddit|linkedin|youtube|yelp|nextdoor|linktr)\.[a-z]+$|(^|\.)(t\.co|x\.com)$/;

/** The last two pages in this tab. Next changes pages without updating document.referrer. */
let here: string | null = null;
let previous: string | null = null;

/** Called on every page (components/VisitCounter.tsx). */
export function rememberPage(pathname: string): void {
  if (pathname === here) return;
  previous = here;
  here = pathname;
}

function fromOurPage(pathname: string): ViewSource {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/categories/")) return "category";
  if (pathname.startsWith("/businesses/")) return "listing";
  return "site";
}

/** Where the page the shopper is on now was opened from. */
export function viewSource(pathname = window.location.pathname): ViewSource {
  // This page may or may not have been remembered yet: effects run children first.
  const last = here === pathname ? previous : here;
  if (last) return fromOurPage(last);

  const params = new URLSearchParams(window.location.search);
  if (params.has("fbclid") || params.has("igshid") || params.has("igsh")) return "social";
  if (!document.referrer) return "direct";
  const from = new URL(document.referrer);
  // Our own page, opened in a new tab.
  if (from.host === window.location.host) return fromOurPage(from.pathname);
  if (SOCIAL.test(from.hostname)) return "social";
  return WEB_SEARCH.test(from.hostname) ? "web_search" : "other_site";
}

const OWN_LISTING_KEY = "clf_own_listing";

/** The dashboard notes which listing is the owner's, on this device only. */
export function rememberOwnListing(slug: string): void {
  try {
    localStorage.setItem(OWN_LISTING_KEY, slug);
  } catch {
    // Storage is blocked: their own visits count, as they did before.
  }
}

/** False for the owner on their own listing, admins, the team and automated browsers. */
export function isShopper(slug: string): boolean {
  try {
    const type = readSession()?.accountType;
    return !navigator.webdriver && type !== "admin" && type !== "team" && localStorage.getItem(OWN_LISTING_KEY) !== slug;
  } catch {
    return true;
  }
}
