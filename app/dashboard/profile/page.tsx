"use client";

import { useState } from "react";
import { useToken } from "@/lib/auth";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useApiResource } from "@/lib/useApiResource";
import { getCategories, type Category, type Business, type BusinessHours, type DayKey } from "@/lib/directory";
import {
  getMyBusiness,
  updateMyBusiness,
  updateMyBusinessHours,
  updateMyCategories,
  getMyCategories,
  type BusinessProfileInput,
} from "@/lib/business-dashboard";
import { DEFAULT_HOURS, validateHours, mapFieldErrorsToDays } from "@/lib/hours";
import FormField from "@/components/FormField";
import HoursEditor from "@/components/HoursEditor";
import MultiSelect from "@/components/dashboard/MultiSelect";
import PremiumUpsell from "@/components/dashboard/PremiumUpsell";
import Toggle from "@/components/dashboard/Toggle";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import {
  formatPhone,
  normalizeFacebook,
  normalizeFields,
  normalizeInstagram,
  normalizePhoneForDisplay,
  normalizeState,
  normalizeUrl,
  normalizeZip,
  type FieldRules,
} from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import ErrorSummary from "@/components/ErrorSummary";

// The plain text fields — address_label/hide_address have their own state below.
type TextFieldKey = Exclude<keyof BusinessProfileInput, "address_label" | "hide_address">;

const BASIC_FIELD_KEYS: TextFieldKey[] = [
  "name",
  "description",
  "address",
  "city",
  "state",
  "zip",
  "phone",
  "email",
  "website_url",
  "about_owner",
  "facebook_url",
  "instagram_url",
  "yelp_url",
];

const PREMIUM_FIELD_KEYS: TextFieldKey[] = [
  "timeline_year_1",
  "timeline_description_1",
  "timeline_year_2",
  "timeline_description_2",
  "timeline_year_3",
  "timeline_description_3",
];

// Every field here is optional on this form: blanks are left out before these run.
const PROFILE_RULES: FieldRules<keyof BusinessProfileInput> = {
  state: "state",
  zip: "zip",
  phone: "phone",
  email: "email",
  website_url: "url",
  yelp_url: "url",
  facebook_url: "facebook",
  instagram_url: "instagram",
};

const PROFILE_FIELDS = {
  name: "Business name",
  description: "Description",
  address: "Street address",
  city: "City",
  state: "State",
  zip: "ZIP",
  address_label: "Address label",
  phone: "Phone",
  website_url: "Website",
  about_owner: "About the owner",
  facebook_url: "Facebook",
  instagram_url: "Instagram",
  yelp_url: "Yelp",
  timeline_year_1: "Timeline year 1",
  timeline_description_1: "Timeline 1 description",
  timeline_year_2: "Timeline year 2",
  timeline_description_2: "Timeline 2 description",
  timeline_year_3: "Timeline year 3",
  timeline_description_3: "Timeline 3 description",
};

function buildForm(business: Business): BusinessProfileInput {
  return {
    name: business.name ?? "",
    description: business.description ?? "",
    address: business.address ?? "",
    city: business.city ?? "",
    state: business.state ?? "",
    zip: business.zip ?? "",
    phone: business.phone ? formatPhone(business.phone) : "",
    email: business.email ?? "",
    website_url: business.website_url ?? "",
    about_owner: business.about_owner ?? "",
    facebook_url: business.facebook_url ?? "",
    instagram_url: business.instagram_url ?? "",
    yelp_url: business.yelp_url ?? "",
    timeline_year_1: business.timeline_year_1 ?? "",
    timeline_year_2: business.timeline_year_2 ?? "",
    timeline_year_3: business.timeline_year_3 ?? "",
    timeline_description_1: business.timeline_description_1 ?? "",
    timeline_description_2: business.timeline_description_2 ?? "",
    timeline_description_3: business.timeline_description_3 ?? "",
  };
}

export default function BusinessProfilePage() {
  const token = useToken();
  const { business, setBusiness } = useBusiness();
  const toast = useToast();
  const isPremium = business.business_tier === "premium";

  const { data: allCategories } = useApiResource<Category[]>(() => getCategories());
  const { data: myCategories, refetch: refetchMyCategories } = useApiResource<Category[]>(
    (token) => getMyCategories(token, business.slug),
    [business.slug]
  );

  const [form, setForm] = useState<BusinessProfileInput>(() => buildForm(business));
  // Kept apart from `form`: a blank label has to be sent (as "") to clear it, unlike the
  // fields above where blanks are omitted, and hide_address is the form's only boolean.
  const [addressLabel, setAddressLabel] = useState(business.address_label ?? "");
  const [hideAddress, setHideAddress] = useState(!!business.hide_address);
  const profileForm = useFormSubmit({ fields: PROFILE_FIELDS });

  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [savingCategories, setSavingCategories] = useState(false);

  const [hoursForm, setHoursForm] = useState<BusinessHours>(() => business.hours ?? DEFAULT_HOURS);
  const [hoursErrors, setHoursErrors] = useState<Partial<Record<DayKey, string>>>({});
  const hoursSubmit = useFormSubmit();

  // Reset the editable form whenever the loaded business changes underneath us.
  const [prevBusiness, setPrevBusiness] = useState(business);
  if (business !== prevBusiness) {
    setPrevBusiness(business);
    setForm(buildForm(business));
    setAddressLabel(business.address_label ?? "");
    setHideAddress(!!business.hide_address);
    setHoursForm(business.hours ?? DEFAULT_HOURS);
  }

  // Sync the category selection once it arrives from its own (async) fetch.
  const [prevMyCategories, setPrevMyCategories] = useState(myCategories);
  if (myCategories !== prevMyCategories) {
    setPrevMyCategories(myCategories);
    if (myCategories) setCategoryIds(myCategories.map((c) => c.id));
  }

  function set<K extends keyof BusinessProfileInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const handleSubmit = profileForm.handleSubmit(async () => {
    if (!token) return;
    const keys = isPremium ? [...BASIC_FIELD_KEYS, ...PREMIUM_FIELD_KEYS] : BASIC_FIELD_KEYS;
    const patch: BusinessProfileInput = {};
    for (const key of keys) {
      const value = form[key];
      // Omit empty-string optional fields entirely rather than sending "" — the
      // backend validates url/number fields whenever they're present at all.
      if (value !== undefined && value !== "") (patch as Record<string, string>)[key] = value;
    }
    // Only when changed — "" is how a label gets cleared.
    if (addressLabel.trim() !== (business.address_label ?? "")) patch.address_label = addressLabel.trim();
    if (hideAddress !== !!business.hide_address) patch.hide_address = hideAddress;
    // Same cleanup the API does (phone digits, 2-letter state, https:// links…), so a
    // format problem is reported here before anything is sent.
    const { values: cleaned, fields } = normalizeFields(patch, PROFILE_RULES);
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    await updateMyBusiness(token, business.slug, cleaned);
    // Don't trust the PUT response's shape for the form — same reasoning as
    // handleSaveCategories below: re-fetch the canonical row from GET /businesses/me
    // instead so every field (not just what we just patched) is correct.
    setBusiness(await getMyBusiness(token));
    toast.success("Business profile updated.");
  });

  async function handleSaveCategories() {
    if (!token) return;
    setSavingCategories(true);
    try {
      // Don't trust the PUT response's shape for the list — just re-fetch from the
      // GET route, which is known to return the `{ id, name, slug }[]` array.
      await updateMyCategories(token, business.slug, categoryIds);
      refetchMyCategories();
      toast.success("Categories updated.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update categories.");
    } finally {
      setSavingCategories(false);
    }
  }

  function handleSaveHours() {
    if (!token) return;
    const clientErrors = validateHours(hoursForm);
    if (Object.keys(clientErrors).length > 0) {
      setHoursErrors(clientErrors);
      return;
    }
    setHoursErrors({});
    void hoursSubmit.run(async () => {
      try {
        await updateMyBusinessHours(token, business.slug, hoursForm);
      } catch (err) {
        // Show day-specific messages on their rows too; the summary lists them all.
        if (err instanceof ApiError) setHoursErrors(mapFieldErrorsToDays(err.fields));
        throw err;
      }
      // Don't trust the PUT response's shape — re-fetch the canonical row, same
      // reasoning as the profile form's own save above.
      setBusiness(await getMyBusiness(token));
      toast.success("Hours updated.");
    });
  }

  return (
    <div className="flex flex-col gap-8 max-w-[640px]">
      <div>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Business Profile</h2>
        <p className="font-body text-[13px] text-[#596155] mt-1">
          Changes to your address trigger re-geocoding for &quot;near me&quot; search.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8">
        <ErrorSummary {...profileForm.summary} />
        <FormField label="Business Name" {...profileForm.field("name")} value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} />
        <FormField
          label="Description"
          {...profileForm.field("description")}
          as="textarea"
          value={form.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
          hint="Leave a blank line to start a new paragraph"
        />
        <FormField label="Street Address" {...profileForm.field("address")} value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} />
        <div className="flex gap-3">
          <FormField label="City" {...profileForm.field("city")} value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} className="flex-1" />
          <FormField label="State" {...profileForm.field("state")} value={form.state ?? ""} onChange={(e) => set("state", e.target.value)} normalize={normalizeState} onNormalize={(v) => set("state", v)} autoComplete="address-level1" className="w-24" />
          <FormField label="Zip" {...profileForm.field("zip")} value={form.zip ?? ""} onChange={(e) => set("zip", e.target.value)} normalize={normalizeZip} onNormalize={(v) => set("zip", v)} inputMode="numeric" autoComplete="postal-code" className="w-28" />
        </div>
        <FormField
          label="Address label"
          {...profileForm.field("address_label")}
          value={addressLabel}
          onChange={(e) => setAddressLabel(e.target.value)}
          maxLength={100}
          placeholder="Find us at the Riverside Market"
          hint="Optional — shown above your address on your public page."
        />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-body font-semibold text-[13px] text-[#423926]">Hide my street address</p>
            <p className="font-body text-[12px] text-[#b7a78c] mt-1">
              Shoppers will see your city and neighborhood, but not your street address or map pin.
            </p>
          </div>
          <Toggle checked={hideAddress} onChange={setHideAddress} label="Hide my street address" />
        </div>
        <FormField label="Phone" {...profileForm.field("phone")} type="tel" autoComplete="tel" value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} normalize={normalizePhoneForDisplay} onNormalize={(v) => set("phone", v)} />

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Links &amp; About
        </p>
        <FormField label="Website" {...profileForm.field("website_url")} value={form.website_url ?? ""} onChange={(e) => set("website_url", e.target.value)} normalize={normalizeUrl} onNormalize={(v) => set("website_url", v)} placeholder="yourshop.com" />
        <FormField
          label="About the Owner"
          {...profileForm.field("about_owner")}
          as="textarea"
          value={form.about_owner ?? ""}
          onChange={(e) => set("about_owner", e.target.value)}
        />
        <div className="flex flex-col gap-4 sm:flex-row">
          <FormField label="Facebook" {...profileForm.field("facebook_url")} value={form.facebook_url ?? ""} onChange={(e) => set("facebook_url", e.target.value)} normalize={normalizeFacebook} onNormalize={(v) => set("facebook_url", v)} placeholder="Page name or link" className="flex-1" />
          <FormField label="Instagram" {...profileForm.field("instagram_url")} value={form.instagram_url ?? ""} onChange={(e) => set("instagram_url", e.target.value)} normalize={normalizeInstagram} onNormalize={(v) => set("instagram_url", v)} placeholder="@yourshop" className="flex-1" />
          <FormField label="Yelp" {...profileForm.field("yelp_url")} value={form.yelp_url ?? ""} onChange={(e) => set("yelp_url", e.target.value)} normalize={normalizeUrl} onNormalize={(v) => set("yelp_url", v)} className="flex-1" />
        </div>

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Premium Timeline
        </p>
        {isPremium ? (
          <>
            {([1, 2, 3] as const).map((n) => (
              <div key={n} className="flex gap-3">
                <FormField
                  label={`Timeline Year ${n}`}
                  {...profileForm.field(`timeline_year_${n}`)}
                  value={form[`timeline_year_${n}` as TextFieldKey] ?? ""}
                  onChange={(e) => set(`timeline_year_${n}` as keyof BusinessProfileInput, e.target.value)}
                  className="w-32"
                />
                <FormField
                  label={`Timeline ${n} Description`}
                  {...profileForm.field(`timeline_description_${n}`)}
                  value={form[`timeline_description_${n}` as TextFieldKey] ?? ""}
                  onChange={(e) => set(`timeline_description_${n}` as keyof BusinessProfileInput, e.target.value)}
                  className="flex-1"
                />
              </div>
            ))}
          </>
        ) : (
          <PremiumUpsell message="The timeline section is available on Premium — show your business's history on your public page." />
        )}

        <button
          type="submit"
          disabled={profileForm.submitting}
          className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {profileForm.submitting ? "Saving..." : "Save Changes"}
        </button>
      </form>

      <div className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8">
        <div>
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Categories</h3>
          <p className="font-body text-[13px] text-[#596155] mt-1">
            Pick 1–20 categories. This drives what shows up when customers filter search by category.
          </p>
        </div>
        <MultiSelect
          options={allCategories ?? []}
          selected={categoryIds}
          onChange={setCategoryIds}
          min={1}
          max={20}
        />
        <button
          type="button"
          onClick={handleSaveCategories}
          disabled={savingCategories || categoryIds.length === 0}
          className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {savingCategories ? "Saving..." : "Save Categories"}
        </button>
      </div>

      <div className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8">
        <div>
          <h3 className="font-display font-bold text-[18px] text-[#423926]">Hours</h3>
          <p className="font-body text-[13px] text-[#596155] mt-1">
            Shown on your public listing. Toggle a day off to mark it closed.
          </p>
        </div>
        <ErrorSummary {...hoursSubmit.summary} />
        <HoursEditor value={hoursForm} onChange={setHoursForm} errors={hoursErrors} />
        <button
          type="button"
          onClick={handleSaveHours}
          disabled={hoursSubmit.submitting}
          className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {hoursSubmit.submitting ? "Saving..." : "Save Hours"}
        </button>
      </div>
    </div>
  );
}
