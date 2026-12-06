"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { cleanLocation, type LocationValues } from "@/lib/listing/location";
import { updateListing } from "@/lib/listing/owner";
import { emptyToNull } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import LocationFields, { LOCATION_FIELD_LABELS } from "../LocationFields";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

const FIELDS = { name: "Business name", ...LOCATION_FIELD_LABELS };

/** Name, how customers find the business, and its address: first asked at signup. */
export default function BusinessStep() {
  const { listing, token, backHref, finish } = useWizard();
  const [name, setName] = useState(listing.name);
  const [location, setLocation] = useState<LocationValues>({
    location_types: listing.location_types,
    address: listing.address ?? "",
    city: listing.city ?? "",
    state: listing.state ?? "",
    zip: listing.zip ?? "",
    show_address: !listing.hide_address,
    address_label: listing.address_label ?? "",
  });
  const form = useFormSubmit({ fields: FIELDS, idPrefix: "business_" });

  const submit = form.handleSubmit(async () => {
    const { payload, fields } = cleanLocation(location);
    if (!name.trim()) fields.name = "Enter your business name.";
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    await updateListing(token, listing.slug, {
      name: name.trim(),
      ...payload,
      hide_address: !location.show_address,
      address_label: emptyToNull(location.address_label),
    });
    await finish();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      <FormField
        label="Business name"
        {...form.field("name")}
        autoComplete="organization"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <LocationFields
        values={location}
        onChange={(patch) => setLocation((v) => ({ ...v, ...patch }))}
        field={form.field}
      />
      <StepActions label="Save and continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
