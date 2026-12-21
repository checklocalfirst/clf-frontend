/**
 * GET /team/listings-board: every business and what its listing is waiting on, for the
 * team dashboard. Team accounts (staff and interns) read it, so it has no owner names,
 * emails, phones or addresses.
 */
import { apiFetch } from "../api";

/** ready: waiting on Tessa's review · needs_work: something required is missing · live · not_paid. */
export type BoardStage = "ready" | "needs_work" | "live" | "not_paid";

export interface BoardListing {
  business_id: number;
  name: string;
  slug: string;
  stage: BoardStage;
  /** 0–100, the same number the owner sees. */
  percent: number;
  /** What blocks going live, e.g. ["Main photo", "Categories"]. Empty when nothing does. */
  waiting_on: string[];
  /** Nice to have, not blocking, e.g. ["Owner photo", "Keywords"]. */
  could_add: string[];
}

export function getListingsBoard(token: string): Promise<BoardListing[]> {
  return apiFetch<BoardListing[]>("/team/listings-board", { token });
}

export const STAGES: { stage: BoardStage; title: string; about: string }[] = [
  { stage: "ready", title: "Ready for review", about: "Paid, with everything a listing needs. Waiting on Tessa to look it over and put it live." },
  { stage: "needs_work", title: "Needs work", about: "Paid, but missing something before it can go live. Start here." },
  { stage: "live", title: "Live", about: "On the website. Some could still use a few extras." },
  { stage: "not_paid", title: "Not paid yet", about: "Signed up but hasn't paid. Nobody works on these until they do." },
];

/** The board's listings grouped by stage, in STAGES order. */
export function groupByStage(listings: readonly BoardListing[]): Record<BoardStage, BoardListing[]> {
  const groups: Record<BoardStage, BoardListing[]> = { ready: [], needs_work: [], live: [], not_paid: [] };
  for (const listing of listings) groups[listing.stage]?.push(listing);
  return groups;
}
