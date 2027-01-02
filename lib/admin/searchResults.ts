import { apiFetch } from "../api";

/** How searches ended. Each search is counted once, under the furthest it got. */
export interface SearchOutcomes {
  searches: number;
  /** Went on to the business: website, call, email, map, social page or discount. */
  acted: number;
  /** Opened a listing and clicked nothing there. */
  opened: number;
  /** Businesses came up and none was opened. */
  ignored: number;
  /** Nothing came up. */
  empty: number;
}

export interface SearchedWord extends SearchOutcomes {
  query: string;
  /** How many businesses came up the last time. */
  results: number;
  last_searched: string;
  /** The listings opened from it, most opened first. */
  businesses: { name: string; slug: string; opened: number; acted: number }[];
}

export interface SearchResultsReport {
  /** When counting started; null until the first search. */
  since: string | null;
  totals: SearchOutcomes;
  words: SearchedWord[];
}

export function getSearchResults(token: string, days: number): Promise<SearchResultsReport> {
  return apiFetch<SearchResultsReport>(`/admin/search-results?days=${days}`, { token });
}

/** Where a word belongs on the page: the most common way its searches went wrong, or "worked". */
export function verdict(word: SearchOutcomes): "worked" | "opened" | "ignored" | "empty" {
  // Worked if at least half the shoppers went on to a business.
  if (word.acted * 2 >= word.searches) return "worked";
  if (word.empty >= word.ignored && word.empty >= word.opened) return "empty";
  return word.ignored >= word.opened ? "ignored" : "opened";
}
