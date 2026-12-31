/**
 * Which address fields a business needs, from how customers find it (PLAN §10.1/§10.2).
 * Signup and the listing wizard both use these, and they mirror the API's validation:
 *   - a storefront needs a street address and ZIP;
 *   - everyone except an online-only business needs a city and state;
 *   - an online-only business has no address at all.
 */
import { normalizeState, normalizeZip, type NormalizeResult } from "@/lib/normalize";
import { LOCATION_TYPES, type LocationType } from "./types";

export type FieldNeed = "required" | "optional" | "hidden";

export interface AddressNeeds {
  street: FieldNeed;
  cityState: FieldNeed;
  zip: FieldNeed;
}

export function isOnlineOnly(types: readonly LocationType[]): boolean {
  return types.length === 1 && types[0] === "online";
}

export function addressNeeds(types: readonly LocationType[]): AddressNeeds {
  if (isOnlineOnly(types)) return { street: "hidden", cityState: "hidden", zip: "hidden" };
  if (types.includes("storefront")) return { street: "required", cityState: "required", zip: "required" };
  return { street: "optional", cityState: "required", zip: "optional" };
}

/** Signup asks only these for a street address; the others can add one later. */
export function needsStreet(types: readonly LocationType[]): boolean {
  return addressNeeds(types).street === "required";
}

/**
 * Adds or removes a chip, keeping the chips' own order so the saved array is stable.
 * "Online only" means exactly that, so choosing it clears the other ways, and choosing any
 * other way clears it. (The API still accepts older rows that mix "online" with others.)
 */
export function toggleLocationType(types: readonly LocationType[], type: LocationType): LocationType[] {
  if (types.includes(type)) return LOCATION_TYPES.filter((t) => t !== type && types.includes(t));
  if (type === "online") return ["online"];
  return LOCATION_TYPES.filter((t) => t !== "online" && (t === type || types.includes(t)));
}

/** What the location fields hold while someone edits them. */
export interface LocationValues {
  location_types: LocationType[];
  address: string;
  city: string;
  state: string;
  zip: string;
  /** Inverse of `hide_address`; the form asks "Show street address on listing". */
  show_address: boolean;
  address_label: string;
}

export const LOCATION_MESSAGES = {
  types: "Choose at least one way customers find you.",
  address: "Enter your street address.",
  city: "Enter your city.",
  state: "Enter your state, like NV.",
  zip: "Enter your 5-digit ZIP code.",
} as const;

/** The cleaned address, ready to send. Hidden fields become null so the API clears them. */
export interface LocationPayload {
  location_types: LocationType[];
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

/**
 * Checks and cleans the location fields. Returns the payload, or the problems keyed by
 * field name (the same names the API uses), so a form can throw them as a validation error.
 */
export function cleanLocation(values: LocationValues): { payload: LocationPayload; fields: Record<string, string> } {
  const needs = addressNeeds(values.location_types);
  const fields: Record<string, string> = {};
  if (values.location_types.length === 0) fields.location_types = LOCATION_MESSAGES.types;

  function take(
    key: "address" | "city" | "state" | "zip",
    need: FieldNeed,
    rule?: (raw: string) => NormalizeResult
  ): string | null {
    if (need === "hidden") return null;
    const raw = values[key].trim();
    if (!raw) {
      if (need === "required") fields[key] = LOCATION_MESSAGES[key];
      return null;
    }
    if (!rule) return raw;
    const result = rule(raw);
    if (result.ok) return result.value;
    fields[key] = result.error;
    return null;
  }

  const payload: LocationPayload = {
    location_types: values.location_types,
    address: take("address", needs.street),
    city: take("city", needs.cityState),
    state: take("state", needs.cityState, normalizeState),
    zip: take("zip", needs.zip, normalizeZip),
  };
  return { payload, fields };
}
