"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { ApiError } from "@/lib/api";
import {
  createDiscount,
  getMyDiscounts,
  updateDiscount,
  type Discount,
  type DiscountInput,
} from "@/lib/business-dashboard";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import DiscountFields, { DISCOUNT_FIELD_LABELS } from "../DiscountFields";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/** The offer every new business starts with (created at signup by the API). */
export const STANDARD_OFFER: DiscountInput = {
  code: "WELCOME10",
  description: "10% off one item",
  discount_type: "percent",
  value: 10,
  active: true,
};

function isStandard(d: Pick<Discount, "code" | "description">): boolean {
  return d.code === STANDARD_OFFER.code && d.description === STANDARD_OFFER.description;
}

/** Checks a custom offer before it's sent. */
export function checkOffer(values: DiscountInput, creating: boolean): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!values.description.trim()) fields.description = 'Describe your offer, like "Free gift wrap with any purchase".';
  if (!(values.value > 0)) fields.value = "Enter an amount greater than 0.";
  else if (values.discount_type === "percent" && values.value > 100) fields.value = "Enter a percent from 1 to 100.";
  if (creating && !values.code.trim()) fields.code = "Enter the code members will show, like WELCOME10.";
  return fields;
}

/**
 * The member discount: keep the current offer with one tap, or write your own. Anything
 * more (several offers, start dates, limits) is on /dashboard/discounts, which uses the
 * same DiscountFields.
 */
export default function DiscountStep() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  const { data: discounts, loading, error, refetch } = useApiResource<Discount[]>(
    (t) => getMyDiscounts(t, listing.slug),
    [listing.slug]
  );
  const [mode, setMode] = useState<"keep" | "own">("keep");
  const [draft, setDraft] = useState<DiscountInput>({ ...STANDARD_OFFER, code: "", description: "" });
  const form = useFormSubmit({ fields: DISCOUNT_FIELD_LABELS, idPrefix: "offer_" });

  // Only used once the offers have loaded (see below).
  const current = discounts?.find((d) => d.active) ?? discounts?.[0] ?? null;
  const shown = current ?? STANDARD_OFFER;

  const submit = form.handleSubmit(async () => {
    if (mode === "keep") {
      // Nothing to change, unless the business has no offer at all yet.
      if (!current) await createDiscount(token, listing.slug, STANDARD_OFFER);
    } else {
      const fields = checkOffer(draft, !current);
      if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
      const offer = { ...draft, description: draft.description.trim(), code: draft.code.trim(), active: true };
      if (current) {
        const { code, ...rest } = offer;
        // A blank code keeps the current one.
        await updateDiscount(token, listing.slug, current.id, code ? offer : rest);
      } else {
        await createDiscount(token, listing.slug, offer);
      }
    }
    await finish();
  });

  if (loading && !discounts) return <p className="font-body text-[14px] text-[#596155]">Loading your offer…</p>;

  // Without the business's offers we can't tell keeping one from creating one: guessing
  // "none yet" made a second welcome offer. So nothing can be saved until they load.
  if (!discounts) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          refetch();
        }}
        className="flex flex-col gap-5"
      >
        <div role="alert" className="rounded-[12px] border border-red-200 bg-red-50 px-5 py-4 flex flex-col gap-1">
          <p className="font-body font-semibold text-[14px] text-red-700">We couldn&apos;t load your current offer.</p>
          {error && <p className="font-body text-[13px] text-red-700">{error}</p>}
        </div>
        <StepActions label="Try again" busy={loading} busyLabel="Loading…" secondary={{ label: "Skip for now", href: nextHref }} backHref={backHref} />
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />

      <div className="rounded-[12px] border border-[#9ca889] bg-[#f0f5ee] px-5 py-4 flex flex-col gap-1">
        <p className="font-display font-bold text-[18px] text-[#2c4a34]">{shown.description}</p>
        <p className="font-body text-[13px] text-[#596155]">
          {isStandard(shown) ? "Our standard welcome offer" : "Your current offer"}
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">Your offer</legend>
        {(["keep", "own"] as const).map((value) => (
          <label key={value} className="flex items-center gap-3 font-body text-[14px] text-[#423926] cursor-pointer">
            <input
              type="radio"
              name="offer_mode"
              value={value}
              checked={mode === value}
              onChange={() => setMode(value)}
              className="w-5 h-5 accent-[#2c4a34]"
            />
            {value === "keep" ? "Keep this offer" : "Write my own"}
          </label>
        ))}
      </fieldset>

      {mode === "own" && (
        <DiscountFields
          variant="offer"
          values={draft}
          onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          field={form.field}
          editing={!!current}
        />
      )}

      <p className="font-body text-[13px] text-[#596155]">
        You can change it anytime from your dashboard.
        {discounts.length > 1 && (
          <>
            {" "}
            You have {discounts.length} offers;{" "}
            <Link href="/dashboard/discounts" className="underline">
              manage them all on the Discounts page
            </Link>
            .
          </>
        )}
      </p>

      <StepActions label="Continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
