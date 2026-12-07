"use client";

import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import LocationFields, { LOCATION_FIELD_LABELS, type LocationFieldName } from "@/components/listing/LocationFields";
import StepActions from "@/components/listing/ui/StepActions";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { signupBusiness } from "@/lib/billing/business";
import { updateListing } from "@/lib/listing/owner";
import { emptyToNull } from "@/lib/normalize";
import { sessionFromAuthResponse, writeSession } from "@/lib/session";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { signupPayload, type EmailTaken, type JoinBusiness, type JoinValues } from "../flow";

const FIELDS: Record<"business_name" | LocationFieldName, string> = {
  business_name: "Business name",
  ...LOCATION_FIELD_LABELS,
};

/**
 * The business name and how customers find it, then "Continue" creates the account and a
 * draft business together (POST /auth/signup/business) and signs the owner in.
 */
export default function BusinessDetailsStep({
  values,
  onChange,
  onSignedUp,
  onEmailTaken,
  onBack,
}: {
  values: JoinValues;
  onChange: (patch: Partial<JoinValues>) => void;
  onSignedUp: (business: JoinBusiness) => void;
  onEmailTaken: (taken: EmailTaken) => void;
  onBack: () => void;
}) {
  const form = useFormSubmit({ fields: FIELDS, idPrefix: "join_" });

  const submit = form.handleSubmit(async () => {
    const prepared = signupPayload(values);
    if (!prepared.ok) throw ApiError.validation(prepared.fields);

    let result;
    try {
      result = await signupBusiness(prepared.body);
    } catch (err) {
      // Both go back to the account step, where the email is.
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") {
        onEmailTaken({ by: "account" });
        return;
      }
      if (err instanceof ApiError && err.code === "BUSINESS_EMAIL_TAKEN") {
        onEmailTaken({ by: "listing", message: err.fields.email ?? err.message });
        return;
      }
      throw err;
    }

    const session = sessionFromAuthResponse(result);
    if (!session) throw new ApiError(500, ERROR_MESSAGES.generic);
    writeSession(session);

    // Signup doesn't take these two yet, so set them straight after. If this fails the
    // owner can change them in "Business and address"; it mustn't stop the signup.
    const label = emptyToNull(values.address_label);
    if (!values.show_address || label) {
      await updateListing(session.access_token, result.business.slug, {
        hide_address: !values.show_address,
        address_label: label,
      }).catch(() => undefined);
    }

    onSignedUp({ slug: result.business.slug, name: result.business.name });
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      <FormField
        label="Business name"
        {...form.field("business_name")}
        autoComplete="organization"
        value={values.business_name}
        onChange={(e) => onChange({ business_name: e.target.value })}
      />
      <LocationFields values={values} onChange={onChange} field={form.field} />
      <StepActions
        label="Continue"
        busyLabel="Creating your account…"
        busy={form.submitting}
        secondary={{ label: "Back", onClick: onBack }}
      />
    </form>
  );
}
