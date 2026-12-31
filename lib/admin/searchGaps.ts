/**
 * What shoppers looked for and didn't find, by section of the directory, and the
 * businesses to contact about it (/admin/search-gaps and /admin/search-leads on the API).
 */
import { apiFetch } from "../api";

export interface NamedBusiness {
  id: number;
  name: string;
}

export interface MissedWord {
  query: string;
  /** Repeats within the same hour count once. */
  times: number;
  last_seen: string;
}

export interface CoveredWord extends MissedWord {
  /** Every listing search finds for it. */
  business_ids: number[];
  /** The first few, to name. */
  businesses: NamedBusiness[];
}

export type LeadStatus = "todo" | "contacted" | "done";

export interface Lead {
  id: number;
  /** invite: not on the site · finish_signup: signed up, not live · ask: live, may carry it. */
  kind: "invite" | "finish_signup" | "ask";
  name: string;
  reason: string | null;
  link: string | null;
  business_id: number | null;
  status: LeadStatus;
  contacted_at: string | null;
  joined: "signed_up" | "live" | null;
}

export interface GapSection {
  category: { id: number; name: string; slug: string };
  times: number;
  /** Visits to the section while nothing was in it. */
  empty_visits: { times: number; last_seen: string } | null;
  live_count: number;
  live: NamedBusiness[];
  words: MissedWord[];
  leads: Lead[];
}

export interface SearchGaps {
  to_do: GapSection[];
  unsorted: MissedWord[];
  covered: { sections: GapSection[]; words: CoveredWord[] };
  ignored: MissedWord[];
  leads_without_section: Lead[];
  words_left_out: number;
}

export const getSearchGaps = (token: string, days: number) => apiFetch<SearchGaps>(`/admin/search-gaps?days=${days}`, { token });

const send = (method: string, path: string, token: string, body?: object) =>
  apiFetch<unknown>(`/admin${path}`, { method, token, ...(body && { body: JSON.stringify(body) }) });

export const sortWord = (token: string, word: { query: string; category_id?: number | null; ignored?: boolean; not_business_ids?: number[] }) =>
  send("PUT", "/search-gaps/words", token, word);
export const addLead = (token: string, lead: { category_id: number; name: string; reason?: string; link?: string }) => send("POST", "/search-leads", token, lead);
export const setLeadStatus = (token: string, id: number, status: LeadStatus) => send("PUT", `/search-leads/${id}`, token, { status });
export const removeLead = (token: string, id: number) => send("DELETE", `/search-leads/${id}`, token);

/** Nothing more to do about this one: it's ticked, or the business it was about is on the site now. */
export function isFinished(lead: Lead): boolean {
  return lead.status === "done" || (lead.kind !== "ask" && lead.joined === "live");
}

/** The one thing to do next for a section, in a sentence. */
export function nextStep({ category, leads }: GapSection): string {
  const open = leads.filter((lead) => !isFinished(lead));
  const waiting = open.find((lead) => lead.status === "todo");
  if (waiting) {
    if (waiting.kind === "ask") return `Ask ${waiting.name}, who's already with us`;
    if (waiting.kind === "finish_signup") return `Help ${waiting.name} finish signing up`;
    return `Invite ${waiting.name}`;
  }
  if (open.length > 0) return `Waiting to hear back from ${open.map((lead) => lead.name).join(", ")}`;
  return `Find a ${category.name} business to invite`;
}

/** What goes on someone's to-do list. The API takes up to 300 characters. */
export function todoFor(lead: Lead, section: string): string {
  const verb = lead.kind === "ask" ? "Ask" : lead.kind === "finish_signup" ? "Help finish signing up:" : "Invite";
  return `${verb} ${lead.name} (${section}).${lead.reason ? ` ${lead.reason}` : ""}`.slice(0, 300);
}

export const timesText = (times: number) => (times === 1 ? "once" : times === 2 ? "twice" : `${times} times`);
