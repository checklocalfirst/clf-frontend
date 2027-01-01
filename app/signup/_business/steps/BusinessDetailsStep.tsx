"use client";

import { useEffect } from "react";
import BotTrap from "@/components/BotTrap";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import ConditionsCheckbox from "@/components/listing/ConditionsCheckbox";
import LocationFields, { LOCATION_FIELD_LABELS, type LocationFieldName } from "@/components/listing/LocationFields";
import MarketPicker, { MARKET_FIELD_LABELS } from "@/components/listing/MarketPicker";
import QuickHours from "@/components/listing/QuickHours";
import StepActions from "@/components/listing/ui/StepActions";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { signupBusiness } from "@/lib/billing/business";
import { prepareBotCheck, withBotCheck } from "@/lib/botCheck";
import { updateMyBusinessHours } from "@/lib/business-dashboard";
import { saveMyStockists } from "@/lib/dashboard-stockists";
import { asksForMarkets, marketPlaces } from "@/lib/listing/markets";
import { asksForHours } from "@/lib/listing/quickHours";
import { updateListing, type ListingPatch } from "@/lib/listing/owner";
import { sessionFromAuthResponse, writeSession } from "@/lib/session";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { signupPayload, takenFrom, type JoinBusiness, type JoinValues, type Taken } from "../flow";

const FIELDS: Record<"business_name" | "hours" | "meets_conditions" | keyof typeof MARKET_FIELD_LABELS | LocationFieldName, string> = {
  business_name: "Business name",
  ...LOCATION_FIELD_LABELS,
  ...MARKET_FIELD_LABELS,
  hours: "Hours",
  meets_conditions: "Your confirmation",
};

/**
 * The business name, how customers find it and when it's open, then "Continue" creates the account and a
 * draft business together (POST /auth/signup/business) and signs the owner in.
 */
export default function BusinessDetailsStep({
  values,
  onChange,
  onSignedUp,
  onTaken,
  onBack,
}: {
  values: JoinValues;
  onChange: (patch: Partial<JoinValues>) => void;
  onSignedUp: (business: JoinBusiness) => void;
  /** The email or phone is taken: those fields are on the account step. */
  onTaken: (taken: Taken) => void;
  onBack: () => void;
}) {
  const form = useFormSubmit({ fields: FIELDS, idPrefix: "join_" });

  useEffect(() => void prepareBotCheck(), []);

  const submit = form.handleSubmit(async (e) => {
    const formElement = e.currentTarget;
    const prepared = signupPayload(values);
    if (!prepared.ok) throw ApiError.validation(prepared.fields);

    let result;
    try {
      result = await signupBusiness(await withBotCheck(prepared.body, formElement));
    } catch (err) {
      // A taken email or phone, or a stolen password, goes back to the account step, where those fields are.
      const taken = takenFrom(err);
      if (taken) return onTaken(taken);
      throw err;
    }

    const session = sessionFromAuthResponse(result);
    if (!session) throw new ApiError(500, ERROR_MESSAGES.generic);
    writeSession(session);

    // Signup doesn't take these, so save them straight after. A failure mustn't stop the
    // signup: missing hours are asked for again before submitting, and the address switch
    // is in "Business and address", and markets in "Shops & Brands".
    const { access_token: token } = session;
    const { slug } = result.business;
    const showsHours = asksForHours(values.location_types) && !values.hours.none;
    const patch: ListingPatch = {
      ...(values.show_address ? {} : { hide_address: true }),
      ...(showsHours ? {} : { show_hours: false }),
    };
    await Promise.allSettled([
      Object.keys(patch).length > 0 && updateListing(token, slug, patch),
      asksForMarkets(values.location_types) && saveMyStockists(token, slug, marketPlaces(values.markets)),
      showsHours && updateMyBusinessHours(token, slug, values.hours.week),
    ]);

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
      <LocationFields values={values} onChange={onChange} field={form.field} brief />
      {asksForMarkets(values.location_types) && (
        <MarketPicker value={values.markets} onChange={(markets) => onChange({ markets })} field={form.field} />
      )}
      {asksForHours(values.location_types) && (
        <QuickHours value={values.hours} onChange={(hours) => onChange({ hours })} field={form.field("hours")} />
      )}
      <ConditionsCheckbox
        checked={values.meets_conditions}
        onChange={(meets_conditions) => onChange({ meets_conditions })}
        field={form.field("meets_conditions")}
      />
      <BotTrap />
      <StepActions
        label="Continue"
        busyLabel="Creating your account…"
        busy={form.submitting}
        secondary={{ label: "Back", onClick: onBack }}
      />
    </form>
  );
}
