import { apiFetch } from "../api";
import { readSession } from "../session";

/**
 * Connects a typed search to what the shopper does next, so we can tell which searches work
 * (Tessa, 2027-01-01). Each search gets a made-up id; opening one of its results, or clicking
 * through to the business from there, sends that id along (trackBusinessEvent). It's kept in
 * this tab only and says nothing about who is searching.
 */

const KEY = "clf_searches";
/** A click this long after the search no longer counts as coming from it. */
const LASTS_MS = 30 * 60 * 1000;
/** Searches remembered at once, for someone going back and forth between a few. */
const MOST = 10;
/** The API keeps at most this many. */
const MOST_SHOWN = 50;

export interface ShownSearch {
  query: string;
  category?: string;
  hadLocation: boolean;
  /** How many businesses the search found, on all its pages. */
  total: number;
  /** The ones on the page being looked at, in order. */
  shown: { id: number; slug: string }[];
}

interface Remembered {
  id: string;
  key: string;
  at: number;
  slugs: string[];
}

/** The searches that still count, latest first. */
function remembered(now: number): Remembered[] {
  const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
  return Array.isArray(saved) ? (saved as Remembered[]).filter(({ at }) => now - at < LASTS_MS) : [];
}

/**
 * Notes that a search's results are on screen. Counts it once: going back to it, its next page
 * or a reload are still the same search. Admins, the team and automated browsers aren't
 * counted. Never throws.
 */
export function noteSearch({ query, category = "", hadLocation, total, shown }: ShownSearch, now = Date.now()): void {
  try {
    const type = readSession()?.accountType;
    if (navigator.webdriver || type === "admin" || type === "team") return;
    const key = JSON.stringify([query.trim().toLowerCase(), category, hadLocation]);
    const searches = remembered(now);
    const before = searches.find((search) => search.key === key);
    const slugs = shown.map(({ slug }) => slug);
    const current: Remembered = {
      id: before?.id ?? crypto.randomUUID(),
      key,
      at: now,
      slugs: [...new Set([...(before?.slugs ?? []), ...slugs])],
    };
    sessionStorage.setItem(KEY, JSON.stringify([current, ...searches.filter((search) => search !== before)].slice(0, MOST)));
    if (before) return;
    void apiFetch("/search/log", {
      method: "POST",
      body: JSON.stringify({
        id: current.id,
        query,
        ...(category && { category }),
        had_location: hadLocation,
        results: total,
        business_ids: shown.slice(0, MOST_SHOWN).map(({ id }) => id),
      }),
    }).catch(() => {});
  } catch {
    // Storage is blocked in this browser, so a click couldn't be matched to its search.
  }
}

/**
 * The search this listing was opened from: the last one on screen in this tab, if it showed
 * the listing. Not an earlier one, or the "You Might Like" ideas under a search that found
 * nothing would count as a success for the search before it.
 */
export function searchBehind(slug: string, now = Date.now()): string | undefined {
  try {
    const [latest] = remembered(now);
    return latest?.slugs.includes(slug) ? latest.id : undefined;
  } catch {
    return undefined;
  }
}
