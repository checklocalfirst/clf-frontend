/**
 * Paging for the public search page (/search?page=2). The page number lives in the URL, so
 * Back and Forward walk through pages and a page can be shared. The API pages /search
 * itself (`pagination` next to `data`); GET /businesses returns every listing, so the
 * "All businesses" view is paged here with the same page size.
 */
import type { Pagination } from "@/lib/api";
import { DEFAULT_MILES, type Nearby } from "@/lib/search/nearby";

/** Results per page: the same as the API's default page size for /search. */
export const SEARCH_PAGE_SIZE = 20;

/** `?page=` as a whole number from 1; anything else (missing, "abc", "0", "-2") is page 1. */
export function parsePage(raw: string | undefined): number {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** One page of a list that came back whole, with the same `pagination` the API sends. */
export function paginate<T>(items: T[], page: number, limit = SEARCH_PAGE_SIZE): { data: T[]; pagination: Pagination } {
  const total = items.length;
  return {
    data: items.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages: total === 0 ? 0 : Math.ceil(total / limit) },
  };
}

/**
 * The page numbers to link to: always the first and last, the current page and one either
 * side, with "gap" where numbers are skipped. 1 … 4 5 6 … 12
 */
export function pageWindow(page: number, totalPages: number): Array<number | "gap"> {
  const shown = new Set([1, totalPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= totalPages));
  const sorted = [...shown].sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    // A gap of exactly one page shows that page instead of "…", which would be no shorter.
    if (prev !== undefined && n - prev === 2) out.push(prev + 1);
    else if (prev !== undefined && n - prev > 2) out.push("gap");
    out.push(n);
  });
  return out;
}

/** "1 result", "12 results". */
export function resultCountLabel(total: number): string {
  return `${total} ${total === 1 ? "result" : "results"}`;
}

export interface SearchParamsInput {
  q?: string;
  category?: string;
  nearby?: Nearby;
  page?: number;
  /** The full list, a page at a time, when nothing else narrows it (plain /search is only a start page). */
  all?: boolean;
}

/** A category's own page (app/categories/[slug]). */
export function categoryHref(slug: string): string {
  return `/categories/${encodeURIComponent(slug)}`;
}

/**
 * A /search URL with only the filters that are set; page 1 is left out. A category with
 * nothing else has its own page, which lists every business in it.
 */
export function searchHref({ q, category, nearby, page, all }: SearchParamsInput): string {
  if (category && !q && !nearby) return categoryHref(category);
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (nearby?.area) {
    params.set("near", nearby.area.slug);
  } else if (nearby) {
    params.set("lat", String(nearby.lat));
    params.set("lng", String(nearby.lng));
  }
  if (nearby && nearby.miles !== DEFAULT_MILES) params.set("within", String(nearby.miles));
  if (all && !q && !category && !nearby) params.set("all", "1");
  if (page && page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}
