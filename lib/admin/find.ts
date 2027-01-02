/** What the find box at the top of the admin area looks through, and how it matches. */
import { TEAM_HOME } from "@/lib/accountAreas";
import { STAGES, type BoardListing } from "@/lib/team/listingsBoard";
import { STATUS_LABELS } from "./businesses";
import { ACCOUNT_TYPE_LABELS, type AdminUser } from "./users";
import type { Business } from "@/lib/directory";

export type FindGroup = "Businesses" | "People" | "Pages";

export interface FindResult {
  key: string;
  group: FindGroup;
  label: string;
  /** Said after the label, e.g. "Live" or an email. */
  detail?: string;
  href: string;
  /** For the Premium mark. */
  businessId?: number;
}

export interface FindPage {
  label: string;
  href: string;
  /** Other words someone might type for it. */
  words?: string;
  detail?: string;
}

const BOARD = `${TEAM_HOME}/listings`;
const SOCIAL = `${TEAM_HOME}/social`;

/** Other names for the menu's own pages, by address. */
export const PAGE_WORDS: Record<string, string> = {
  "/admin": "overview dashboard numbers messages to-do",
  [TEAM_HOME]: "overview dashboard messages to-do",
  [BOARD]: "needs work ready for tessa contact history",
  [SOCIAL]: "social media planner campaigns evergreen ideas posts captions instagram facebook",
  [`${TEAM_HOME}/appointments`]: "bookings visits schedule hours",
  [`${TEAM_HOME}/files`]: "documents drive upload word pdf",
  [`${TEAM_HOME}/notes`]: "meeting notes writing docs",
  "/admin/businesses": "listings directory shops",
  "/admin/users": "users accounts members owners shoppers team access",
  "/admin/pilot-survey": "feedback answers questions testimonials",
  "/admin/analytics": "clicks views visits numbers",
};

/** Pages inside a page, which the menu doesn't list. */
const TEAM_PAGES: FindPage[] = [
  { label: "Newsletter", detail: "Marketing", href: `${SOCIAL}?view=newsletter`, words: "email locals issue" },
  { label: "Calendar", detail: "Marketing", href: `${SOCIAL}?view=calendar`, words: "posts month schedule" },
  { label: "Grid preview", detail: "Marketing", href: `${SOCIAL}?view=grid`, words: "instagram" },
  { label: "Stories", detail: "Marketing", href: `${SOCIAL}?view=stories`, words: "instagram" },
  { label: "Photos", detail: "Marketing", href: `${SOCIAL}?view=photos`, words: "pictures albums" },
  { label: "Brand kit", detail: "Marketing", href: `${SOCIAL}?view=brand`, words: "logo colors fonts" },
  { label: "Guide", detail: "Marketing", href: `${SOCIAL}?view=guide`, words: "how to rules" },
];

const ADMIN_PAGES: FindPage[] = [
  { label: "Approve", detail: "Listings board", href: `${BOARD}?tab=approve`, words: "reviews photos wording edits waiting" },
  { label: "Reminders", detail: "Listings board", href: `${BOARD}?tab=reminders`, words: "emails unfinished never signed in" },
  { label: "Signup problems", detail: "Listings board", href: `${BOARD}?tab=signup-problems`, words: "sign up checkout payment" },
  { label: "All keywords", detail: "Businesses", href: "/admin/services", words: "services offerings" },
  { label: "All discounts", detail: "Businesses", href: "/admin/discounts", words: "deals codes redemptions" },
  { label: "Categories", detail: "Businesses", href: "/admin/categories", words: "sections" },
  { label: "Activity history", detail: "Businesses", href: "/admin/activity", words: "changes log" },
  { label: "Missed searches", detail: "Search words", href: "/admin/search-misses", words: "not found reach out invite outreach leads" },
  { label: "Did they find it?", detail: "Search words", href: "/admin/search-results", words: "searches results clicks worked analytics" },
];

export function insidePages(isAdmin: boolean): FindPage[] {
  return isAdmin ? [...ADMIN_PAGES, ...TEAM_PAGES] : TEAM_PAGES;
}

/** Lowercase without accents or apostrophes, so "studio lie" finds "Studio Lié" and "joes" finds "Joe's". */
function plain(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\p{M}'’]/gu, "");
}

/**
 * How well `text` answers the search: 0 when it starts with it, 1 when every word typed starts
 * a word in it, 2 when every word is somewhere in it, null when one is missing.
 */
export function matchRank(text: string, query: string): number | null {
  const hay = plain(text);
  const needle = plain(query).trim();
  const words = needle.split(/\s+/).filter(Boolean);
  if (words.length === 0 || !words.every((word) => hay.includes(word))) return null;
  if (hay.startsWith(needle)) return 0;
  const starts = hay.split(/[^\p{L}\p{N}]+/u);
  return words.every((word) => starts.some((start) => start.startsWith(word))) ? 1 : 2;
}

/** The best matches first, then A to Z. `text` is what is searched: the label comes first in it. */
function best(items: { text: string; result: FindResult }[], query: string, most: number): FindResult[] {
  return items
    .flatMap(({ text, result }) => {
      const rank = matchRank(text, query);
      return rank === null ? [] : [{ rank, result }];
    })
    .sort((a, b) => a.rank - b.rank || a.result.label.localeCompare(b.result.label))
    .slice(0, most)
    .map(({ result }) => result);
}

export interface FindSources {
  isAdmin: boolean;
  pages: readonly FindPage[];
  listings: readonly BoardListing[];
  /** Admins only: the API's own matches. They include businesses that are off the board. */
  businesses: readonly Business[];
  people: readonly AdminUser[];
}

export function findResults(query: string, { isAdmin, pages, listings, businesses, people }: FindSources): FindResult[] {
  if (!query.trim()) return [];
  const onBoard = new Set(listings.map(({ business_id }) => business_id));
  const businessItems = [
    ...listings.map((listing) => ({
      text: `${listing.name} ${listing.contact?.owner_first_name ?? ""}`,
      result: {
        key: `business-${listing.business_id}`,
        group: "Businesses" as const,
        label: listing.name,
        detail: STAGES.find(({ stage }) => stage === listing.stage)?.title,
        // Team accounts can't open the admin's business page; the board has what they need.
        href: isAdmin ? `/admin/businesses/${listing.business_id}` : `${BOARD}?open=${listing.business_id}`,
        businessId: listing.business_id,
      },
    })),
    ...businesses
      .filter(({ id }) => !onBoard.has(id))
      .map((business) => ({
        text: business.name,
        result: {
          key: `business-${business.id}`,
          group: "Businesses" as const,
          label: business.name,
          detail: STATUS_LABELS[business.status],
          href: `/admin/businesses/${business.id}`,
          businessId: business.id,
        },
      })),
  ];
  const peopleItems = people.map((person) => ({
    text: `${person.first_name} ${person.last_name} ${person.email}`,
    result: {
      key: `person-${person.user_id}`,
      group: "People" as const,
      label: `${person.first_name} ${person.last_name}`.trim() || person.email,
      detail: `${ACCOUNT_TYPE_LABELS[person.account_type] ?? person.account_type}, ${person.email}`,
      href: `/admin/users/${person.user_id}`,
    },
  }));
  const pageItems = pages.map(({ label, href, words, detail }) => ({
    text: `${label} ${words ?? ""}`,
    result: { key: `page-${href}`, group: "Pages" as const, label, detail, href },
  }));
  return [...best(businessItems, query, 6), ...best(peopleItems, query, 5), ...best(pageItems, query, 4)];
}
