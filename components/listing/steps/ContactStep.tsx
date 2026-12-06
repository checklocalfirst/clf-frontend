"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { updateListing } from "@/lib/listing/owner";
import { cleanTextFields, hasProblems } from "@/lib/listing/patch";
import { formatPhone, normalizeEmail, normalizePhoneForDisplay } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import StepActions, { secondaryLinkCls } from "../ui/StepActions";
import SwitchRow from "../ui/SwitchRow";
import { useWizard } from "../wizard/WizardContext";

const FIELDS = {
  phone: { label: "Business phone", id: "contact_phone" },
  email: { label: "Business email", id: "contact_email" },
  private_contact_name: { label: "Private contact name", id: "contact_private_name" },
  private_contact_email: { label: "Private contact email", id: "contact_private_email" },
};

/**
 * Phone and email, each with a "Show on listing" switch, and an optional private contact
 * for someone who manages the listing for the owner (only our team sees it).
 */
export default function ContactStep() {
  const { listing, token, backHref, finish } = useWizard();
  const [values, setValues] = useState({
    phone: listing.phone ? formatPhone(listing.phone) : "",
    email: listing.email ?? "",
    private_contact_name: listing.private_contact_name ?? "",
    private_contact_email: listing.private_contact_email ?? "",
  });
  const [showPhone, setShowPhone] = useState(listing.show_phone);
  const [showEmail, setShowEmail] = useState(listing.show_email);
  const [privateOpen, setPrivateOpen] = useState(!!(listing.private_contact_name || listing.private_contact_email));
  const form = useFormSubmit({ fields: FIELDS });

  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  const submit = form.handleSubmit(async () => {
    const { patch, fields } = cleanTextFields(values, {
      phone: { rule: "phone" },
      // The listing always keeps an email (the database requires one); hide it instead.
      email: { rule: "email", requiredMessage: "Enter an email address, like hello@yourshop.com. You can hide it below." },
      private_contact_email: { rule: "email" },
    });
    if (hasProblems(fields)) throw ApiError.validation(fields);
    await updateListing(token, listing.slug, {
      ...patch,
      email: patch.email ?? undefined,
      show_phone: showPhone,
      show_email: showEmail,
    });
    await finish();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />

      <FormField
        label="Business phone"
        {...form.field("phone")}
        type="tel"
        autoComplete="tel"
        placeholder="(775) 555-0142"
        value={values.phone}
        onChange={(e) => set("phone")(e.target.value)}
        normalize={normalizePhoneForDisplay}
        onNormalize={set("phone")}
      />
      <SwitchRow label="Show phone on listing" checked={showPhone} onChange={setShowPhone} />

      <FormField
        label="Business email"
        {...form.field("email")}
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={(e) => set("email")(e.target.value)}
        normalize={normalizeEmail}
        onNormalize={set("email")}
      />
      <SwitchRow label="Show email on listing" checked={showEmail} onChange={setShowEmail} />

      {privateOpen ? (
        <fieldset className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
          <legend className="font-body font-semibold text-[13px] text-[#423926] pb-2">
            Someone else manages this listing
          </legend>
          <FormField
            label="Private contact name"
            {...form.field("private_contact_name")}
            autoComplete="name"
            maxLength={100}
            value={values.private_contact_name}
            onChange={(e) => set("private_contact_name")(e.target.value)}
          />
          <FormField
            label="Private contact email"
            {...form.field("private_contact_email")}
            type="email"
            hint="Only our team sees this."
            value={values.private_contact_email}
            onChange={(e) => set("private_contact_email")(e.target.value)}
            normalize={normalizeEmail}
            onNormalize={set("private_contact_email")}
          />
        </fieldset>
      ) : (
        <button type="button" onClick={() => setPrivateOpen(true)} className={`${secondaryLinkCls} self-start`}>
          Someone else manages this listing?
        </button>
      )}

      <StepActions label="Continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
