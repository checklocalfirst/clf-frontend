"use client";

import FormField from "@/components/FormField";
import type { DiscountInput } from "@/lib/business-dashboard";

export type DiscountFieldName = "description" | "code" | "starts_at" | "max_redemptions";

/** The labels useFormSubmit needs for the summary, keyed by the API's field names. */
export const DISCOUNT_FIELD_LABELS = {
  description: "Your offer",
  code: "Code",
  starts_at: "Starts",
  max_redemptions: "Max redemptions",
} as const satisfies Record<DiscountFieldName, string>;

export const EMPTY_DISCOUNT: DiscountInput = {
  code: "",
  description: "",
  discount_type: "percent",
  value: 0,
  starts_at: "",
  max_redemptions: undefined,
  active: true,
};

/**
 * The fields of one member discount. The one editor for discounts: /dashboard/discounts
 * shows every field, and the wizard's "Write my own" shows the offer and code.
 * The amount is read from the offer's own words (offerInput), so owners never fill it in.
 */
export default function DiscountFields({
  values,
  onChange,
  field,
  variant = "full",
  editing = false,
}: {
  values: DiscountInput;
  onChange: (patch: Partial<DiscountInput>) => void;
  field: (name: DiscountFieldName) => { id: string; error?: string };
  /** "offer": just what members see and the code. "full": scheduling and limits too. */
  variant?: "full" | "offer";
  /** Editing an existing discount, where a blank code keeps the current one. */
  editing?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FormField
        label={DISCOUNT_FIELD_LABELS.description}
        {...field("description")}
        placeholder="e.g. 10% off one item, or free gift wrap"
        maxLength={500}
        value={values.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
      <FormField
        label={editing ? "New code (leave blank to keep the current one)" : DISCOUNT_FIELD_LABELS.code}
        {...field("code")}
        hint="Members show this code at checkout."
        maxLength={50}
        autoCapitalize="characters"
        value={values.code}
        onChange={(e) => onChange({ code: e.target.value })}
      />
      {variant === "full" && (
        <>
          <FormField
            label={DISCOUNT_FIELD_LABELS.starts_at}
            {...field("starts_at")}
            type="date"
            value={values.starts_at ?? ""}
            onChange={(e) => onChange({ starts_at: e.target.value })}
          />
          <FormField
            label={`${DISCOUNT_FIELD_LABELS.max_redemptions} (optional)`}
            {...field("max_redemptions")}
            type="number"
            min={1}
            value={values.max_redemptions ?? ""}
            onChange={(e) => onChange({ max_redemptions: e.target.value ? Number(e.target.value) : undefined })}
          />
          <label className="flex items-center gap-2 font-body text-[13px] text-[#423926]">
            <input
              type="checkbox"
              checked={values.active ?? true}
              onChange={(e) => onChange({ active: e.target.checked })}
            />
            Active
          </label>
        </>
      )}
    </div>
  );
}
