"use client";

import FormField from "@/components/FormField";
import { normalizeState, normalizeZip } from "@/lib/normalize";
import { addressNeeds, isOnlineOnly, toggleLocationType, type LocationValues } from "@/lib/listing/location";
import { LOCATION_TYPES, LOCATION_TYPE_LABELS } from "@/lib/listing/types";
import ChipGroup from "./ui/ChipGroup";
import Notice from "./ui/Notice";
import SwitchRow from "./ui/SwitchRow";

/** The useFormSubmit `field(name)` result for one of these fields. */
type FieldProps = { id: string; error?: string; onInput?: () => void };
export type LocationFieldName = "location_types" | "address" | "city" | "state" | "zip" | "address_label";

/** Labels for useFormSubmit's error summary, keyed by the API's field names. */
export const LOCATION_FIELD_LABELS = {
  location_types: "How customers find you",
  address: "Street address",
  city: "City",
  state: "State",
  zip: "ZIP",
  address_label: "Address label",
} as const satisfies Record<LocationFieldName, string>;

/**
 * "How do customers find you?" plus the address fields that choice needs. Shared by
 * business signup and the wizard's "Business and address" step, so the rules (and the
 * online-only shortcut) are the same in both.
 *
 * Shows: a storefront needs a full address; other types need a city and state, with the
 * street optional; "Online only" on its own hides the address entirely.
 */
export default function LocationFields({
  values,
  onChange,
  field,
  brief = false,
}: {
  values: LocationValues;
  onChange: (patch: Partial<LocationValues>) => void;
  field: (name: LocationFieldName) => FieldProps;
  /** Signup: only what's required. The rest is in "Business and address" afterwards. */
  brief?: boolean;
}) {
  const needs = addressNeeds(values.location_types);
  const showStreet = brief ? needs.street === "required" : needs.street !== "hidden";
  const label = (text: string, need: "required" | "optional" | "hidden") =>
    need === "optional" ? `${text} (optional)` : text;
  const typesField = field("location_types");

  return (
    <div className="flex flex-col gap-5">
      <ChipGroup
        {...typesField}
        label="How do customers find you?"
        hint="Choose every one that fits."
        options={LOCATION_TYPES.map((value) => ({ value, label: LOCATION_TYPE_LABELS[value] }))}
        selected={values.location_types}
        onToggle={(type) => onChange({ location_types: toggleLocationType(values.location_types, type) })}
      />

      {isOnlineOnly(values.location_types) ? (
        <Notice role="status">No street address needed. Shoppers will see your website and links instead.</Notice>
      ) : (
        <div className="flex flex-col gap-4">
          {showStreet && (
            <FormField
              label={label("Street address", needs.street)}
              {...field("address")}
              autoComplete="street-address"
              value={values.address}
              onChange={(e) => onChange({ address: e.target.value })}
            />
          )}
          <div
            className={`grid grid-cols-1 gap-4 ${showStreet || !brief ? "sm:grid-cols-[2fr_1fr_1fr]" : "sm:grid-cols-[2fr_1fr]"}`}
          >
            <FormField
              label="City"
              {...field("city")}
              autoComplete="address-level2"
              value={values.city}
              onChange={(e) => onChange({ city: e.target.value })}
            />
            <FormField
              label="State"
              {...field("state")}
              autoComplete="address-level1"
              placeholder="NV"
              value={values.state}
              onChange={(e) => onChange({ state: e.target.value })}
              normalize={normalizeState}
              onNormalize={(state) => onChange({ state })}
            />
            {(showStreet || !brief) && (
              <FormField
                label={label("ZIP", needs.zip)}
                {...field("zip")}
                autoComplete="postal-code"
                inputMode="numeric"
                value={values.zip}
                onChange={(e) => onChange({ zip: e.target.value })}
                normalize={normalizeZip}
                onNormalize={(zip) => onChange({ zip })}
              />
            )}
          </div>
          {showStreet && (
            <SwitchRow
              label="Show street address on listing"
              detail="When it's off, shoppers see your city but not your street or a map pin."
              checked={values.show_address}
              onChange={(show_address) => onChange({ show_address })}
            />
          )}
          {!brief && (
            <FormField
              label="Address label (optional)"
              {...field("address_label")}
              placeholder="e.g. Inside the Midtown Market"
              maxLength={100}
              value={values.address_label}
              onChange={(e) => onChange({ address_label: e.target.value })}
            />
          )}
        </div>
      )}
    </div>
  );
}
