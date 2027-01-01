/**
 * The owner's listing as the wave-2 API returns it (PLAN §10.2), and how customers find
 * the business. Reading is defensive (`readOwnerListing`) so the dashboard keeps working
 * against an API that doesn't send the new fields yet: missing switches count as "show",
 * missing location types as a storefront, and missing completeness as unknown.
 */
import type { OwnerBusiness } from "@/lib/directory";
import { isBillingStatus, type BillingStatus } from "@/lib/billing/plans";
import { readOwnerTextEdits, type OwnerTextEdits } from "./textReview";

export const LOCATION_TYPES = ["storefront", "appointment", "market", "service_area", "online"] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

/** Chip labels, in the order the chips appear. */
export const LOCATION_TYPE_LABELS: Readonly<Record<LocationType, string>> = {
  storefront: "Storefront",
  appointment: "By appointment",
  market: "Markets & pop-ups",
  service_area: "Service area",
  online: "Online only",
};

export function isLocationType(value: unknown): value is LocationType {
  return typeof value === "string" && (LOCATION_TYPES as readonly string[]).includes(value);
}

/** One line of the completeness checklist (`computeCompleteness` in the API is the source). */
export interface CompletenessItem {
  key: string;
  label: string;
  done: boolean;
  required: boolean;
  /** What's missing, in the owner's words: shown under an unfinished item. */
  hint?: string;
  /** Photos uploaded but not reviewed yet. */
  state?: "pending_review";
  /** Website route of the wizard step, e.g. /dashboard/listing/about. */
  href: string;
}

export interface Completeness {
  percent: number;
  ready_to_submit: boolean;
  items: CompletenessItem[];
}

/** GET /businesses/me with the wave-2 owner fields. */
export interface OwnerListing extends Omit<OwnerBusiness, "phone" | "email" | "city" | "state"> {
  phone: string | null;
  email: string | null;
  // Null for online-only businesses.
  city: string | null;
  state: string | null;
  show_phone: boolean;
  show_email: boolean;
  show_hours: boolean;
  location_types: LocationType[];
  primary_category_id: number | null;
  private_contact_name: string | null;
  private_contact_email: string | null;
  listing_submitted_at: string | null;
  billing_status: BillingStatus;
  /** Null when the API is older than wave 2 and doesn't compute it. */
  completeness: Completeness | null;
  /** True once the listing has been live: changes to its words wait for review (PLAN §11). */
  text_review_required: boolean;
  /** Per field, the owner's edit in review or the latest one that wasn't published. */
  text_edits: OwnerTextEdits;
  /** Set while the listing is back in draft because our team asked for changes. */
  changes_requested: ChangesRequested | null;
  /** When the owner confirmed the conditions; null: not yet; undefined: the API couldn't say. */
  conditions_confirmed_at?: string | null;
}

/** Our team sent the listing back ("Needs changes"); `note` is what they asked for, as emailed. */
export interface ChangesRequested {
  note: string | null;
  requested_at: string;
}

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

function readChangesRequested(value: unknown): ChangesRequested | null {
  if (!isRecord(value) || typeof value.requested_at !== "string") return null;
  const note = str(value.note);
  return { note: note?.trim() ? note : null, requested_at: value.requested_at };
}

/** Reads the API's completeness; null when it's missing or malformed. */
export function readCompleteness(value: unknown): Completeness | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const items: CompletenessItem[] = [];
  for (const item of value.items) {
    if (!isRecord(item) || typeof item.key !== "string") continue;
    items.push({
      key: item.key,
      label: str(item.label) ?? item.key,
      done: item.done === true,
      required: item.required === true,
      ...(typeof item.hint === "string" && item.hint ? { hint: item.hint } : {}),
      ...(item.state === "pending_review" ? { state: "pending_review" as const } : {}),
      href: str(item.href) ?? "",
    });
  }
  return {
    percent: typeof value.percent === "number" ? value.percent : 0,
    ready_to_submit: value.ready_to_submit === true,
    items,
  };
}

/**
 * Builds an OwnerListing from GET /businesses/me. Accepts the business object itself or a
 * one-item array (the contract says "each business"; today the API returns one object).
 */
export function readOwnerListing(data: unknown): OwnerListing {
  const raw: Raw = Array.isArray(data) ? (isRecord(data[0]) ? data[0] : {}) : isRecord(data) ? data : {};
  const types = Array.isArray(raw.location_types) ? raw.location_types.filter(isLocationType) : [];
  const primary = raw.primary_category_id;
  return {
    ...(raw as unknown as OwnerBusiness),
    phone: str(raw.phone),
    email: str(raw.email),
    city: str(raw.city),
    state: str(raw.state),
    // Only an explicit false hides something: that's the database default too.
    show_phone: raw.show_phone !== false,
    show_email: raw.show_email !== false,
    show_hours: raw.show_hours !== false,
    location_types: types.length > 0 ? types : ["storefront"],
    primary_category_id: typeof primary === "number" ? primary : null,
    private_contact_name: str(raw.private_contact_name),
    private_contact_email: str(raw.private_contact_email),
    listing_submitted_at: str(raw.listing_submitted_at),
    // Rows from before migration 043 are paying customers.
    billing_status: isBillingStatus(raw.billing_status) ? raw.billing_status : "active",
    completeness: readCompleteness(raw.completeness),
    text_review_required: raw.text_review_required === true,
    text_edits: readOwnerTextEdits(raw.text_edits),
    changes_requested: readChangesRequested(raw.changes_requested),
    conditions_confirmed_at: raw.conditions_confirmed_at === null ? null : (str(raw.conditions_confirmed_at) ?? undefined),
  };
}
