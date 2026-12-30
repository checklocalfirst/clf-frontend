"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { updateListing } from "@/lib/listing/owner";
import { isBuilding } from "@/lib/listing/steps";
import { cleanTextFields, hasProblems } from "@/lib/listing/patch";
import { NORMALIZERS, type NormalizerName } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

type LinkKey = "website_url" | "instagram_url" | "facebook_url" | "yelp_url";

const LINKS: { key: LinkKey; label: string; placeholder: string; rule: NormalizerName; inputMode?: "url" }[] = [
  { key: "website_url", label: "Website", placeholder: "yourshop.com", rule: "url", inputMode: "url" },
  { key: "instagram_url", label: "Instagram", placeholder: "@handle or link", rule: "instagram" },
  { key: "facebook_url", label: "Facebook", placeholder: "Page name or link", rule: "facebook" },
  { key: "yelp_url", label: "Yelp", placeholder: "Link to your Yelp business page", rule: "url", inputMode: "url" },
];

const FIELDS = Object.fromEntries(LINKS.map((l) => [l.key, { label: l.label, id: `links_${l.key}` }])) as Record<
  LinkKey,
  { label: string; id: string }
>;

const RULES = Object.fromEntries(LINKS.map((l) => [l.key, { rule: l.rule }]));

/** "Saves as https://www.instagram.com/examplegoods", so owners see exactly what's stored. */
function savesAs(rule: NormalizerName, raw: string): string | undefined {
  if (!raw.trim()) return undefined;
  const result = NORMALIZERS[rule](raw);
  return result.ok ? `Saves as ${result.value}` : undefined;
}

function keepAsTyped(): void {}

/** Website and social links, all optional, typed however the owner knows them. */
export default function LinksStep() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  const [values, setValues] = useState<Record<LinkKey, string>>({
    website_url: listing.website_url ?? "",
    instagram_url: listing.instagram_url ?? "",
    facebook_url: listing.facebook_url ?? "",
    yelp_url: listing.yelp_url ?? "",
  });
  const form = useFormSubmit({ fields: FIELDS });
  // Few owners have a Yelp page they want to share, so new ones aren't asked while signing up.
  const links = LINKS.filter((l) => l.key !== "yelp_url" || listing.yelp_url || !isBuilding(listing));

  const submit = form.handleSubmit(async () => {
    const { patch, fields } = cleanTextFields(values, RULES);
    if (hasProblems(fields)) throw ApiError.validation(fields);
    await updateListing(token, listing.slug, patch);
    await finish();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {links.map((link) => (
        <FormField
          key={link.key}
          label={link.label}
          {...form.field(link.key)}
          inputMode={link.inputMode}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={link.placeholder}
          hint={savesAs(link.rule, values[link.key])}
          value={values[link.key]}
          onChange={(e) => setValues((v) => ({ ...v, [link.key]: e.target.value }))}
          // Checked on blur so a typo shows straight away, but what they typed stays in the
          // box: the "Saves as" hint shows the cleaned link instead of rewriting it.
          normalize={NORMALIZERS[link.rule]}
          onNormalize={keepAsTyped}
        />
      ))}
      <StepActions
        label="Continue"
        busy={form.submitting}
        secondary={{ label: "Skip for now", href: nextHref }}
        backHref={backHref}
      />
    </form>
  );
}
