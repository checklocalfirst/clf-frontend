"use client";

import { useState } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useToast } from "@/components/dashboard/ToastProvider";
import ErrorSummary from "@/components/ErrorSummary";
import ConditionsCheckbox from "@/components/listing/ConditionsCheckbox";
import { primaryButtonCls } from "@/components/listing/ui/StepActions";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { CONFIRMATION_MISSING } from "@/lib/conditions";
import { confirmConditions } from "@/lib/listing/owner";
import type { OwnerListing } from "@/lib/listing/types";
import { ibmPlexSans } from "@/lib/plexSans";
import { useFormSubmit } from "@/lib/useFormSubmit";
import "@/components/listing/signup-look.css";

const FIELDS = { conditions: "Your confirmation" };

/**
 * Asks an owner who joined before the sign-up box existed to confirm their business meets
 * the conditions. Goes away for good once they have.
 */
export default function ConditionsCard({ listing }: { listing: OwnerListing }) {
  const token = useToken();
  const toast = useToast();
  const { business, setBusiness } = useBusiness();
  const [checked, setChecked] = useState(false);
  const form = useFormSubmit({ fields: FIELDS, idPrefix: "confirm_" });

  // Only null means "not yet". Missing means the API couldn't say, so don't ask twice.
  if (listing.conditions_confirmed_at !== null) return null;

  const submit = form.handleSubmit(async () => {
    if (!checked) throw ApiError.validation({ conditions: CONFIRMATION_MISSING });
    if (!token) return;
    const saved = await confirmConditions(token, listing.slug);
    setBusiness({ ...business, ...saved });
    toast.success("Thank you! You're all set.");
  });

  return (
    <section
      aria-labelledby="conditions-heading"
      className={`signup-look ${ibmPlexSans.variable} rounded-[16px] border border-[#9ca889] bg-[#f0f5ee] p-6`}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <h3 id="conditions-heading" className="font-display font-bold text-[18px] text-[#423926]">
          One quick thing: confirm your business is local first
        </h3>
        <ErrorSummary {...form.summary} />
        <ConditionsCheckbox checked={checked} onChange={setChecked} field={form.field("conditions")} />
        <button type="submit" disabled={form.submitting} className={`${primaryButtonCls} self-start`}>
          {form.submitting ? "Saving…" : "Confirm"}
        </button>
      </form>
    </section>
  );
}
