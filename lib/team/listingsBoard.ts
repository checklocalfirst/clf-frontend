/**
 * GET /team/listings-board: every business and what its listing is waiting on, for the
 * team dashboard. Team accounts (staff and interns) read it. It has the listing's own
 * phone and email and the owner's first name, so the team can reach owners; owners'
 * login emails and private contact details stay admin-only.
 */
import { apiFetch } from "../api";

/** ready: waiting on Tessa's review · needs_work: something required is missing · live · not_paid. */
export type BoardStage = "ready" | "needs_work" | "live" | "not_paid";

/** One thing still to do on a listing. `required` ones keep it from going live. */
export interface BoardTodo {
  label: string;
  required: boolean;
}

export interface BoardListing {
  business_id: number;
  name: string;
  slug: string;
  stage: BoardStage;
  /** 0–100, the same number the owner sees. */
  percent: number;
  /** To-dos the team can write from their website and socials (About, categories, keywords, hours). Required first. */
  we_can_do: BoardTodo[];
  /** To-dos only the owner can give: photos, their own story, a real discount. Required first. */
  need_from_owner: BoardTodo[];
  /** The newest contact, logged by the team or emailed by the website. Missing from older APIs. */
  last_contact?: LastContact | null;
  contact_count?: number;
  /** The business's public Instagram link, for a quick DM. */
  instagram_url?: string | null;
  /** The owner pressed Submit, so it waits on the Approve tab. Missing from older APIs. */
  submitted?: boolean;
  /** The listing's own phone and email and the owner's first name. Missing from older APIs. */
  contact?: { owner_first_name: string | null; phone: string | null; email: string | null };
}

export function getListingsBoard(token: string): Promise<BoardListing[]> {
  return apiFetch<BoardListing[]>("/team/listings-board", { token });
}

export const STAGES: { stage: BoardStage; title: string; about: string }[] = [
  { stage: "ready", title: "Ready for Tessa", about: "Paid, with everything a listing needs. Waiting on Tessa to look it over and put it live." },
  { stage: "needs_work", title: "Needs work", about: "Paid, but missing something before it can go live. Start with what we can do ourselves." },
  { stage: "live", title: "Live", about: "On the website. Some could still use a few extras." },
  { stage: "not_paid", title: "Not paid yet", about: "Signed up but hasn't paid. Nobody works on these until they do." },
];

/** The stage to open the board on: the first with listings to act on. Only admins act on "Ready for Tessa". */
export function firstStage(groups: Record<BoardStage, readonly BoardListing[]>, isAdmin: boolean): BoardStage {
  const order: BoardStage[] = isAdmin ? ["ready", "needs_work", "live"] : ["needs_work", "ready", "live"];
  return order.find((stage) => groups[stage].length > 0) ?? "needs_work";
}

/** The board's listings grouped by stage, in STAGES order. */
export function groupByStage(listings: readonly BoardListing[]): Record<BoardStage, BoardListing[]> {
  const groups: Record<BoardStage, BoardListing[]> = { ready: [], needs_work: [], live: [], not_paid: [] };
  for (const listing of listings) groups[listing.stage]?.push(listing);
  return groups;
}

/* ── Contact history (GET/POST/DELETE /team/listings/:id/contacts) ───────── */

export type ContactChannel = "email" | "instagram" | "facebook" | "text" | "phone" | "in_person" | "other";

/** How each way of reaching an owner reads, in the order the "Log a contact" menu offers them. */
export const CHANNEL_LABELS: Record<ContactChannel, string> = {
  instagram: "Instagram DM",
  email: "Email",
  text: "Text",
  phone: "Phone call",
  facebook: "Facebook message",
  in_person: "In person",
  other: "Other",
};

/** A business's newest contact: logged by the team, or an email the website sent. */
export interface LastContact {
  channel: ContactChannel;
  at: string;
  source: "team" | "website";
}

export function lastContactLabel(last: LastContact): string {
  return last.source === "website" ? "Website email" : CHANNEL_LABELS[last.channel];
}

export interface ContactEntry {
  /** Set for team entries (so they can be removed); null for an email the website sent. */
  id: number | null;
  source: "team" | "website";
  channel: ContactChannel;
  /** The website email's template name, e.g. "finish_listing". */
  email_kind: string | null;
  /** A website email's id, to read its exact words with readEmail. Missing from older APIs. */
  email_id?: number | null;
  /** Whether that email can be opened (not for sign-in links; billing ones are admin-only). */
  can_read?: boolean;
  /** A website email's subject line, when kept. */
  subject?: string | null;
  note: string | null;
  /** What a team member sent by hand, e.g. an email pasted from Gmail. */
  message?: string | null;
  at: string;
  /** First name of whoever logged or sent it; null for automatic emails. */
  by: string | null;
  can_remove: boolean;
}

/** Website emails by template name, as the team would describe them. Unknown names read as words. */
const EMAIL_LABELS: Record<string, string> = {
  welcome_receipt: "Welcome email",
  welcome_no_charge: "Welcome email",
  finish_signup: "Reminder: finish signing up",
  finish_listing: "Reminder: finish your listing",
  pilot_survey: "Feedback survey",
  listing_incomplete: "Reminder: finish your listing",
  sign_in_link: "Sign-in link",
  listing_submitted: "Listing received",
  photos_pending: "Photos received",
  photo_review: "Photo review results",
  text_pending: "Wording changes received",
  text_review: "Wording review results",
  review_results: "Review results",
  premium_ending: "Free Premium is ending",
  membership_cancelled: "Membership cancelled",
  membership_kept: "Membership kept",
};

/** What a history entry says happened, e.g. "Instagram DM" or "Website email: Reminder: finish your listing". */
export function contactTitle(entry: Pick<ContactEntry, "source" | "channel" | "email_kind">): string {
  if (entry.source === "website") {
    const kind = entry.email_kind ?? "";
    return `Website email: ${EMAIL_LABELS[kind] ?? (kind.replace(/_/g, " ") || "email")}`;
  }
  return CHANNEL_LABELS[entry.channel] ?? "Other";
}

/** "today", "yesterday", "3 days ago": how long since a contact, so nobody doubles up. */
export function daysAgo(iso: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export function getContacts(token: string, businessId: number): Promise<ContactEntry[]> {
  return apiFetch<ContactEntry[]>(`/team/listings/${businessId}/contacts`, { token });
}

export function logContact(
  token: string,
  businessId: number,
  input: { channel: ContactChannel; note?: string; message?: string; contacted_at?: string }
): Promise<{ id: number }> {
  return apiFetch(`/team/listings/${businessId}/contacts`, { method: "POST", token, body: JSON.stringify(input) });
}

/** The exact words of an email the website sent (contact history "Read it"). */
export function readEmail(token: string, businessId: number, emailId: number): Promise<{ subject: string | null; text: string }> {
  return apiFetch(`/team/listings/${businessId}/emails/${emailId}`, { token });
}

export function removeContact(token: string, businessId: number, contactId: number): Promise<void> {
  return apiFetch<void>(`/team/listings/${businessId}/contacts/${contactId}`, { method: "DELETE", token });
}

/** Where an old /admin/needs-attention?tab=… link now goes on the listings board. */
export function needsAttentionHref(tab: string | undefined): string {
  if (tab === "signup-problems") return "/admin/team/listings?tab=signup-problems";
  if (tab === "ready") return "/admin/team/listings?tab=approve&type=listings";
  return "/admin/team/listings?tab=reminders";
}
