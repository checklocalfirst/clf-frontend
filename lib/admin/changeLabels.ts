/**
 * Words for the business change log (the admin Activity pages): one place that turns the
 * API's action keys, field names and stored values into what an admin reads. Anything the
 * API adds later still shows, as a readable version of its key, until it's named here.
 */
import type { BillingStatus } from "../billing/plans";
import type { BusinessStatus } from "../directory";
import { DAY_KEYS, DAY_LABELS, formatDayRange } from "../hours";
import { isLocationType, LOCATION_TYPE_LABELS } from "../listing/types";
import type { ChangeAction, ChangeLogEntry } from "./changeLog";

export const ACTION_LABELS: Record<ChangeAction, string> = {
  profile_updated: "Listing details updated",
  hours_updated: "Hours updated",
  categories_updated: "Categories updated",
  // The API calls keywords "services".
  service_created: "Keyword added",
  service_updated: "Keyword changed",
  service_deleted: "Keyword removed",
  status_changed: "Status changed",
  listing_submitted: "Submitted for review",
  listing_needs_changes: "Sent back for changes",
  text_edit_published: "Wording edit published",
  billing_updated: "Billing updated",
  business_created: "Business created",
  business_deleted: "Business deleted",
};

/** Every field the API logs (LOGGED_BUSINESS_FIELDS and the per-action extras), named as the admin pages name them. */
const FIELD_LABELS: Record<string, string> = {
  name: "Business name",
  description: "Description",
  address: "Street address",
  city: "City",
  state: "State",
  zip: "ZIP",
  phone: "Phone",
  email: "Email",
  address_label: "Address label",
  website_url: "Website",
  about_owner: "Meet the owner",
  facebook_url: "Facebook",
  instagram_url: "Instagram",
  yelp_url: "Yelp",
  hide_address: "Street address on listing",
  show_phone: "Phone on listing",
  show_email: "Email on listing",
  show_hours: "Hours on listing",
  location_types: "How customers find them",
  latitude: "Latitude",
  longitude: "Longitude",
  neighborhood: "Neighborhood",
  private_contact_name: "Private contact name",
  private_contact_email: "Private contact email",
  timeline_year_1: "Timeline year 1",
  timeline_description_1: "Timeline 1 description",
  timeline_year_2: "Timeline year 2",
  timeline_description_2: "Timeline 2 description",
  timeline_year_3: "Timeline year 3",
  timeline_description_3: "Timeline 3 description",
  hours: "Hours",
  business_tier: "Tier",
  is_comped: "Free of charge",
  premium_until: "Free Premium until",
  status: "Status",
  categories: "Categories",
  primary_category_id: "Main category",
  billing_status: "Billing",
  slug: "Web address",
  listing_submitted_at: "Submitted for review",
  review_note: "Note to the owner",
  category_id: "Category",
};

/** A keyword's fields (LOGGED_SERVICE_FIELDS), which share names with the business's. */
const KEYWORD_FIELD_LABELS: Record<string, string> = {
  name: "Keyword",
  description: "Keyword description",
  category_id: "Category",
};

const isKeywordAction = (action: string | undefined) => action?.startsWith("service_") ?? false;

const STATUS_WORDS: Record<BusinessStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  suspended: "Suspended",
  rejected: "Rejected",
};

const BILLING_WORDS: Record<BillingStatus, string> = {
  awaiting_payment: "Awaiting payment",
  active: "Active",
  past_due: "Past due",
  canceled: "Canceled",
};

const TIER_WORDS: Record<string, string> = { basic: "Basic", premium: "Premium" };

/** "text_edit_published" → "Text edit published", for keys nobody has named yet. */
function readable(key: string): string {
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function actionLabel(action: string): string {
  return ACTION_LABELS[action as ChangeAction] ?? readable(action);
}

/** A logged field's name. Pass the entry's action: a keyword's `name` is the keyword, not the business name. */
export function fieldLabel(field: string, action?: string): string {
  if (isKeywordAction(action) && KEYWORD_FIELD_LABELS[field]) return KEYWORD_FIELD_LABELS[field];
  return FIELD_LABELS[field] ?? readable(field);
}

type LoggedChanges = ChangeLogEntry["changes"];

/** The keyword a keyword entry is about: its name before a removal, else its (new) name. */
function keywordOf(action: string, changes: LoggedChanges): string | null {
  if (!isKeywordAction(action)) return null;
  const name = changes?.name;
  const keyword = action === "service_deleted" ? name?.from : (name?.to ?? name?.from);
  return typeof keyword === "string" && keyword.trim() ? keyword : null;
}

/** An entry's heading: the action, and for a keyword which one, e.g. "Keyword added: decaf". */
export function entryTitle(action: string, changes: LoggedChanges): string {
  const keyword = keywordOf(action, changes);
  return keyword ? `${actionLabel(action)}: ${keyword}` : actionLabel(action);
}

/**
 * The changes to list under an entry's heading. Adding or removing a keyword names it in the
 * heading already, so its name isn't listed again (a rename still is).
 */
export function listedChanges(action: string, changes: LoggedChanges): [string, { from: unknown; to: unknown }][] {
  const all = Object.entries(changes ?? {});
  const named = keywordOf(action, changes) !== null && action !== "service_updated";
  return named ? all.filter(([field]) => field !== "name") : all;
}

/** Names the log can't carry itself: category ids are stored, names live in the categories list. */
export interface ChangeValueNames {
  categories: ReadonlyMap<number, string>;
}

export function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** A calendar day with no time (YYYY-MM-DD), e.g. premium_until. */
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function lookup(words: Record<string, string>, value: unknown): string {
  return typeof value === "string" ? (words[value] ?? readable(value)) : String(value);
}

/** One item of a list value (a category object, a location type or a plain string). */
export function listItemLabel(field: string, item: unknown): string {
  if (field === "location_types" && isLocationType(item)) return LOCATION_TYPE_LABELS[item];
  if (item && typeof item === "object") {
    const o = item as Record<string, unknown>;
    return String(o.name ?? o.slug ?? o.id ?? JSON.stringify(o));
  }
  return String(item);
}

/**
 * A logged value as words: "Shown"/"Hidden" for the listing switches, "Yes"/"No" for other
 * booleans, status and billing words, category names instead of ids, dates as dates.
 * Empty values are "" (the caller says "set to" or "cleared" instead).
 */
export function formatChangeValue(field: string, value: unknown, names: ChangeValueNames): string {
  if (isEmptyValue(value)) return "";
  if (typeof value === "boolean") {
    if (field === "hide_address") return value ? "Hidden" : "Shown";
    if (field.startsWith("show_")) return value ? "Shown" : "Hidden";
    return value ? "Yes" : "No";
  }
  if (field === "status") return lookup(STATUS_WORDS, value);
  if (field === "billing_status") return lookup(BILLING_WORDS, value);
  if (field === "business_tier") return lookup(TIER_WORDS, value);
  if (field === "primary_category_id" || field === "category_id") {
    const id = Number(value);
    return names.categories.get(id) ?? `Category #${String(value)}`;
  }
  if (field === "slug" && typeof value === "string") return `/businesses/${value}`;
  if (Array.isArray(value)) return value.map((item) => listItemLabel(field, item)).join(", ");
  const day = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
  if (day) {
    // Built from its parts so it can't shift a day in time zones behind UTC.
    const date = new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
    return date.toLocaleDateString(undefined, { dateStyle: "medium" });
  }
  if (typeof value === "string" && ISO_DATE.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** Hours is a seven-day object, so list just the days that changed: "Monday: 9:00 AM – 5:00 PM → Closed". */
export function hoursChanges(from: unknown, to: unknown): string[] {
  if (isEmptyValue(from) && !isEmptyValue(to)) return ["Hours added"];
  if (!isEmptyValue(from) && isEmptyValue(to)) return ["Hours removed"];
  const before = (from && typeof from === "object" ? from : {}) as Record<string, Parameters<typeof formatDayRange>[0]>;
  const after = (to && typeof to === "object" ? to : {}) as Record<string, Parameters<typeof formatDayRange>[0]>;
  return DAY_KEYS.filter((day) => formatDayRange(before[day]) !== formatDayRange(after[day])).map(
    (day) => `${DAY_LABELS[day]}: ${formatDayRange(before[day])} → ${formatDayRange(after[day])}`
  );
}

/** A list value's change as what was added and removed: "Added Storefront · Removed Online only". */
export function listChanges(field: string, from: unknown, to: unknown): string {
  const before = (Array.isArray(from) ? from : []).map((item) => listItemLabel(field, item));
  const after = (Array.isArray(to) ? to : []).map((item) => listItemLabel(field, item));
  const added = after.filter((x) => !before.includes(x));
  const removed = before.filter((x) => !after.includes(x));
  const parts = [added.length && `Added ${added.join(", ")}`, removed.length && `Removed ${removed.join(", ")}`].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Reordered";
}
