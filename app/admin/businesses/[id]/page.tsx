"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToken } from "@/lib/auth";
import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import {
  updateBusinessStatus,
  updateBusinessFull,
  setPilot,
  setFeatured,
  setCarousel,
  deleteAdminBusiness,
  statusChangeConfirmation,
  BUSINESS_STATUSES,
  STATUS_LABELS,
  type AdminBusinessEditInput,
  type BusinessFull,
} from "@/lib/admin/businesses";
import type { BusinessHours, BusinessStatus, BusinessTier, DayKey } from "@/lib/directory";
import { hoursProblemFields, mapFieldErrorsToDays, validateHours } from "@/lib/hours";
import FormField from "@/components/FormField";
import OptionalHoursEditor from "@/components/OptionalHoursEditor";
import { useRefreshPremium } from "@/components/admin/PremiumMark";
import ReviewedFieldHistory from "@/components/admin/business/ReviewedFieldHistory";
import ChipGroup from "@/components/listing/ui/ChipGroup";
import SwitchRow from "@/components/listing/ui/SwitchRow";
import { toggleLocationType } from "@/lib/listing/location";
import { LOCATION_TYPES, LOCATION_TYPE_LABELS } from "@/lib/listing/types";
import Toggle from "@/components/dashboard/Toggle";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { CONDITIONS_HREF, CONDITIONS_TITLE } from "@/lib/conditions";
import { formatDate } from "@/lib/dates";
import {
  formatPhone,
  normalizeEmail,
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
import { reviewsHref } from "@/lib/admin/reviews";

// Optional everywhere on this form: blanks are left out before these run.
const EDIT_RULES: FieldRules<keyof AdminBusinessEditInput> = {
  state: "state",
  zip: "zip",
  phone: "phone",
  email: "email",
  website_url: "url",
  yelp_url: "url",
  facebook_url: "facebook",
  instagram_url: "instagram",
};

const EDIT_FIELDS = {
  business_tier: { label: "Tier", id: "business_tier" },
  premium_until: { label: "Free Premium until", id: "admin_premium_until" },
  name: "Business name",
  description: "Description",
  address: "Street address",
  city: "City",
  state: "State",
  zip: "ZIP",
  address_label: "Address label",
  phone: "Phone",
  email: "Email",
  latitude: { label: "Latitude", id: "admin_lat" },
  longitude: { label: "Longitude", id: "admin_lng" },
  neighborhood: "Neighborhood",
  website_url: { label: "Website", id: "admin_website" },
  about_owner: { label: "Meet the owner", id: "admin_about" },
  facebook_url: { label: "Facebook", id: "admin_fb" },
  instagram_url: { label: "Instagram", id: "admin_ig" },
  yelp_url: { label: "Yelp", id: "admin_yelp" },
  timeline_year_1: "Timeline year 1",
  timeline_description_1: "Timeline 1 description",
  timeline_year_2: "Timeline year 2",
  timeline_description_2: "Timeline 2 description",
  timeline_year_3: "Timeline year 3",
  timeline_description_3: "Timeline 3 description",
  location_types: { label: "How customers find them", id: "admin_location_types" },
  private_contact_name: { label: "Private contact name", id: "admin_private_name" },
  private_contact_email: { label: "Private contact email", id: "admin_private_email" },
};

const LOCATION_OPTIONS = LOCATION_TYPES.map((value) => ({ value, label: LOCATION_TYPE_LABELS[value] }));

function buildForm(business: BusinessFull): AdminBusinessEditInput {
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
    business_tier: business.business_tier,
    premium_until: business.premium_until ?? "",
    latitude: business.latitude ?? undefined,
    longitude: business.longitude ?? undefined,
    neighborhood: business.neighborhood ?? "",
    address_label: business.address_label ?? "",
    hide_address: !!business.hide_address,
    multiple_owners: !!business.multiple_owners,
    show_phone: business.show_phone,
    show_email: business.show_email,
    show_hours: business.show_hours,
    location_types: business.location_types,
    private_contact_name: business.private_contact_name ?? "",
    private_contact_email: business.private_contact_email ?? "",
  };
}

export default function AdminBusinessProfilePage() {
  const token = useToken();
  const router = useRouter();
  const { business, setBusiness, refetch } = useAdminBusiness();
  const refreshPremium = useRefreshPremium();
  const toast = useToast();
  const confirm = useConfirm();

  const [statusSaving, setStatusSaving] = useState(false);
  const [form, setForm] = useState<AdminBusinessEditInput>(() => buildForm(business));
  const editor = useFormSubmit({ fields: EDIT_FIELDS, idPrefix: "admin_" });

  // Null while the business has no hours and the admin hasn't chosen "Add hours": nothing
  // is made up, so a save can only send hours the admin entered.
  const [hoursForm, setHoursForm] = useState<BusinessHours | null>(() => business.hours);
  const [hoursTouched, setHoursTouched] = useState(false);
  const [hoursErrors, setHoursErrors] = useState<Partial<Record<DayKey, string>>>({});

  // Reset the editable form whenever the admin-loaded business changes underneath us.
  const [prevBusiness, setPrevBusiness] = useState(business);
  if (business !== prevBusiness) {
    setPrevBusiness(business);
    setForm(buildForm(business));
    setHoursForm(business.hours);
    setHoursTouched(false);
    setHoursErrors({});
  }

  function set<K extends keyof AdminBusinessEditInput>(key: K, value: AdminBusinessEditInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function saveStatus(status: BusinessStatus) {
    if (!token) return;
    // Don't trust the PATCH response's shape for the flag — apply the value we
    // already know we just sent, same reasoning as the other mutation responses
    // in this codebase (categories, business profile, services).
    await updateBusinessStatus(token, business.id, status);
    setBusiness({ ...business, status });
    toast.success(`Status set to ${STATUS_LABELS[status]}.`);
  }

  function handleStatusChange(status: BusinessStatus) {
    // Taking a live listing off the site is one click away, so it's confirmed first.
    // The dialog reports a failure itself and stays open for a retry.
    const confirmation = statusChangeConfirmation(business.name, business.status, status);
    if (confirmation) {
      confirm.ask({ ...confirmation, onConfirm: () => saveStatus(status) });
      return;
    }
    setStatusSaving(true);
    saveStatus(status)
      .catch((err) => toast.error(err instanceof ApiError ? err.message : "Couldn't update status."))
      .finally(() => setStatusSaving(false));
  }

  const handleSubmit = editor.handleSubmit(async () => {
    if (!token) return;

    // Only validate/send hours when admin actually touched the editor — sending the
    // key at all (even unchanged) is optional, and a partial/invalid object gets
    // rejected outright, so skip the whole check when it's untouched. A blank week
    // (just after "Add hours") fails here until every day is filled in or Closed.
    const hours = hoursTouched ? hoursForm : null;
    if (hours) {
      const problems = validateHours(hours);
      setHoursErrors(problems);
      // Same as the owner's wizard: the rows show each problem, the summary names the day.
      if (Object.keys(problems).length > 0) throw ApiError.validation(hoursProblemFields(problems));
    } else {
      setHoursErrors({});
    }

    // Omit empty-string optional fields entirely rather than sending "" — the backend
    // validates url/number fields whenever they're present at all, and "" fails both
    // (e.g. an unset website_url, or a blank timeline_year coercing to 0).
    const patch: AdminBusinessEditInput = {};
    const { address_label, hide_address, multiple_owners, private_contact_name, private_contact_email, premium_until, ...rest } = form;
    for (const [key, value] of Object.entries(rest) as [keyof AdminBusinessEditInput, unknown][]) {
      if (value === "") continue;
      if (value !== undefined) (patch as Record<string, unknown>)[key] = value;
    }
    // Only when changed — "" is how a label gets cleared, so it can't go through the loop above.
    const label = (address_label ?? "").trim();
    if (label !== (business.address_label ?? "")) patch.address_label = label;
    if (hide_address !== !!business.hide_address) patch.hide_address = hide_address;
    if (multiple_owners !== !!business.multiple_owners) patch.multiple_owners = multiple_owners;
    // The private contact can be cleared, so it's sent (as null when blank) only when changed.
    const contactName = (private_contact_name ?? "").trim();
    if (contactName !== (business.private_contact_name ?? "")) patch.private_contact_name = contactName || null;
    const contactEmail = (private_contact_email ?? "").trim();
    if (contactEmail !== (business.private_contact_email ?? "")) patch.private_contact_email = contactEmail || null;
    // Free Premium end date: sent only when changed (null clears it). Left alone on an
    // upgrade to Premium, the API fills in three months from today.
    // A move down to Basic clears it on the API's side.
    if (rest.business_tier === "premium" && (premium_until ?? "") !== (business.premium_until ?? "")) {
      patch.premium_until = premium_until || null;
    }
    // Optional key — only send it when admin actually edited hours, never as
    // null/partial.
    if (hours) patch.hours = hours;
    // Same cleanup the API does (phone digits, 2-letter state, https:// links…).
    const { values: cleaned, fields } = normalizeFields(patch, EDIT_RULES);
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    try {
      await updateBusinessFull(token, business.id, cleaned);
      // Re-read the whole business: a change to reviewed words adds to their history.
      refetch();
      refreshPremium();
      toast.success("Business updated.");
    } catch (err) {
      // Day-specific hours problems also show on their rows; the summary lists them all.
      if (err instanceof ApiError && hours) setHoursErrors(mapFieldErrorsToDays(err.fields));
      throw err;
    }
  });

  async function handlePilotToggle(next: boolean) {
    if (!token) return;
    try {
      // Don't trust the PATCH response's shape for the flag — apply the value we
      // already know we just sent, same reasoning as the other mutation responses
      // in this codebase (categories, business profile, services).
      await setPilot(token, business.id, next);
      setBusiness({ ...business, pilot_business: next });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update pilot status.");
    }
  }

  function handleFeaturedToggle(next: boolean) {
    if (!token) return;
    if (!next) {
      setFeatured(token, business.id, false)
        .then(() => {
          setBusiness({ ...business, is_featured: false });
          toast.success("Skipped. The next business in turn is featured now.");
        })
        .catch((err) => toast.error(err instanceof ApiError ? err.message : "Couldn't update."));
      return;
    }
    confirm.ask({
      title: "Feature this business today?",
      body: "It takes the home page spot for the rest of today. The spot moves to the next Premium business in turn tomorrow, as it does every day.",
      danger: false,
      confirmLabel: "Feature it today",
      onConfirm: async () => {
        await setFeatured(token, business.id, true);
        setBusiness({ ...business, is_featured: true });
        toast.success("Featured for the rest of today.");
      },
    });
  }

  async function handleCarouselToggle(next: boolean) {
    if (!token) return;
    try {
      await setCarousel(token, business.id, next);
      setBusiness({ ...business, in_carousel: next });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update carousel status.");
    }
  }

  function handleDelete() {
    confirm.ask({
      title: "Delete this business permanently?",
      body: `This permanently deletes "${business.name}" and its services, photos and discounts. The owner's login is deleted too, unless they're an admin or own another business.`,
      confirmLabel: "Delete everything",
      onConfirm: async () => {
        if (!token) return;
        const { account_deleted } = await deleteAdminBusiness(token, business.id);
        toast.success(account_deleted ? "Business and owner login deleted." : "Business deleted. The owner's login was kept.");
        router.push("/admin/businesses");
      },
    });
  }

  const isPremium = business.business_tier === "premium";

  return (
    <div className="flex flex-col gap-8 max-w-[680px]">
      <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest">Status</p>
        <div className="flex flex-wrap gap-2">
          {BUSINESS_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleStatusChange(s)}
              aria-pressed={business.status === s}
              disabled={statusSaving || business.status === s}
              className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] uppercase transition-colors cursor-pointer disabled:cursor-default ${
                business.status === s
                  ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                  : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <p className="font-body text-[12px] text-[#596155]">
          Approved listings are live on the site. A listing needs at least one category before it can be approved.
        </p>
        {business.conditions_confirmed_at !== undefined && (
          <p className="font-body text-[14px] text-[#423926]">
            <Link href={CONDITIONS_HREF} target="_blank" className="underline">{CONDITIONS_TITLE}</Link>:{" "}
            <strong>
              {business.conditions_confirmed_at
                ? `the owner confirmed on ${formatDate(business.conditions_confirmed_at)}`
                : "waiting for the owner to confirm"}
            </strong>
          </p>
        )}
      </div>

      <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest">Flags</p>
        <div className="flex items-center justify-between">
          <span className="font-body text-[14px] text-[#423926]">Pilot business</span>
          <Toggle checked={!!business.pilot_business} onChange={handlePilotToggle} label="Pilot business" />
        </div>
        <div className="flex items-center justify-between">
          <span className="font-body text-[14px] text-[#423926]">Featured (homepage hero)</span>
          <Toggle checked={business.is_featured} onChange={handleFeaturedToggle} disabled={!isPremium} label="Featured (homepage hero)" />
        </div>
        {isPremium && (
          <p className="font-body text-[12px] text-[#596155]">
            The home page features a different Premium business with a photo every day, taking turns. Switch this on to
            feature this one for the rest of today, or off to skip to the next business now.
          </p>
        )}
        <div className="flex items-center justify-between">
          <span className="font-body text-[14px] text-[#423926]">In carousel</span>
          <Toggle checked={business.in_carousel} onChange={handleCarouselToggle} disabled={!isPremium} label="In carousel" />
        </div>
        {!isPremium && (
          <p className="font-body text-[12px] text-[#b7a78c]">Featured and carousel need the Premium tier.</p>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8"
      >
        <p className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest">Full editor</p>
        <ErrorSummary {...editor.summary} />

        <FormField
          label="Tier"
          {...editor.field("business_tier")}
          as="select"
          value={form.business_tier ?? "basic"}
          onChange={(e) => set("business_tier", e.target.value as BusinessTier)}
        >
          <option value="basic">Basic</option>
          <option value="premium">Premium</option>
        </FormField>

        {form.business_tier === "premium" && (
          <FormField
            label="Free Premium until"
            {...editor.field("premium_until")}
            type="date"
            value={form.premium_until ?? ""}
            onChange={(e) => set("premium_until", e.target.value)}
            hint={
              business.business_tier === "premium"
                ? "Premium is free for them until this date. They get a reminder email before then, and they stay on Premium unless they choose Basic. If they already pay for Premium, leave this blank."
                : "When you save, this is set to 3 months from today. You can pick a different date."
            }
          />
        )}
        {business.business_tier === "premium" && business.premium_until && (
          <p className="font-body text-[13px] text-[#596155] -mt-2">
            Owner&apos;s choice for after that day:{" "}
            <strong>
              {business.premium_choice === "basic"
                ? "Switch to Basic"
                : business.premium_choice === "premium"
                  ? "Keep Premium"
                  : "not chosen yet (they'll stay on Premium)"}
            </strong>
            . They get a reminder email 3 days before.
          </p>
        )}

        <p className="font-body text-[12px] text-[#596155]">
          Changes to the name, description, about the owner and timeline text go live when you save, and show as
          &ldquo;by admin&rdquo; in that field&apos;s history. Owners&apos; own edits are reviewed on the{" "}
          <Link href={reviewsHref("text")} className="underline">Approve tab on the listings board</Link>.
        </p>
        <FormField label="Business name" {...editor.field("name")} value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} />
        <ReviewedFieldHistory field="name" edits={business.text_edits} live={business.name} />
        <FormField label="Description" {...editor.field("description")} as="textarea" value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
        <ReviewedFieldHistory field="description" edits={business.text_edits} live={business.description ?? null} />
        <ChipGroup
          {...editor.field("location_types")}
          label="How customers find them"
          options={LOCATION_OPTIONS}
          selected={form.location_types ?? []}
          onToggle={(type) => set("location_types", toggleLocationType(form.location_types ?? [], type))}
        />
        <FormField label="Street address" {...editor.field("address")} value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} />
        <div className="flex gap-3">
          <FormField label="City" {...editor.field("city")} value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} className="flex-1" />
          <FormField label="State" {...editor.field("state")} value={form.state ?? ""} onChange={(e) => set("state", e.target.value)} normalize={normalizeState} onNormalize={(v) => set("state", v)} className="w-24" />
          <FormField label="ZIP" {...editor.field("zip")} value={form.zip ?? ""} onChange={(e) => set("zip", e.target.value)} normalize={normalizeZip} onNormalize={(v) => set("zip", v)} className="w-28" />
        </div>
        <FormField
          label="Address label"
          {...editor.field("address_label")}
          value={form.address_label ?? ""}
          onChange={(e) => set("address_label", e.target.value)}
          maxLength={100}
          placeholder="Find us at the Riverside Market"
        />
        {/* Same wording and direction as the owner's switch (LocationFields); stored as hide_address. */}
        <SwitchRow
          label="Show street address on listing"
          detail="When it's off, shoppers see the city but not the street or a map pin."
          checked={!form.hide_address}
          onChange={(show) => set("hide_address", !show)}
        />
        <div className="flex flex-col gap-4 sm:flex-row">
          <FormField label="Phone" {...editor.field("phone")} type="tel" value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} normalize={normalizePhoneForDisplay} onNormalize={(v) => set("phone", v)} className="flex-1" />
          <FormField label="Email" {...editor.field("email")} type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} normalize={normalizeEmail} onNormalize={(v) => set("email", v)} className="flex-1" />
        </div>
        <SwitchRow label="Show phone on listing" checked={form.show_phone ?? true} onChange={(next) => set("show_phone", next)} />
        <SwitchRow label="Show email on listing" checked={form.show_email ?? true} onChange={(next) => set("show_email", next)} />
        <SwitchRow label="Show hours on listing" checked={form.show_hours ?? true} onChange={(next) => set("show_hours", next)} />

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Private contact (never shown publicly)
        </p>
        <div className="flex flex-col gap-4 sm:flex-row">
          <FormField label="Private contact name" {...editor.field("private_contact_name")} value={form.private_contact_name ?? ""} onChange={(e) => set("private_contact_name", e.target.value)} maxLength={100} className="flex-1" />
          <FormField label="Private contact email" {...editor.field("private_contact_email")} type="email" value={form.private_contact_email ?? ""} onChange={(e) => set("private_contact_email", e.target.value)} normalize={normalizeEmail} onNormalize={(v) => set("private_contact_email", v)} className="flex-1" />
        </div>
        <p className="font-body text-[12px] text-[#596155]">
          Primary category:{" "}
          {business.categories.find((c) => c.id === business.primary_category_id)?.name ?? "not set"}.{" "}
          <Link href={`/admin/businesses/${business.id}/categories`} className="underline">Change it on the Categories tab</Link>.
        </p>

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Geocoding override
        </p>
        <div className="flex gap-3">
          <FormField
            label="Latitude"
            {...editor.field("latitude")}
            type="number"
            step="any"
            value={form.latitude ?? ""}
            onChange={(e) => set("latitude", e.target.value ? Number(e.target.value) : undefined)}
            className="flex-1"
          />
          <FormField
            label="Longitude"
            {...editor.field("longitude")}
            type="number"
            step="any"
            value={form.longitude ?? ""}
            onChange={(e) => set("longitude", e.target.value ? Number(e.target.value) : undefined)}
            className="flex-1"
          />
          <FormField
            label="Neighborhood"
            {...editor.field("neighborhood")}
            value={form.neighborhood ?? ""}
            onChange={(e) => set("neighborhood", e.target.value)}
            className="flex-1"
          />
        </div>

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Links and owner story
        </p>
        <FormField label="Website" {...editor.field("website_url")} value={form.website_url ?? ""} onChange={(e) => set("website_url", e.target.value)} normalize={normalizeUrl} onNormalize={(v) => set("website_url", v)} />
        <FormField label="Meet the owner" {...editor.field("about_owner")} as="textarea" value={form.about_owner ?? ""} onChange={(e) => set("about_owner", e.target.value)} />
        <ReviewedFieldHistory field="about_owner" edits={business.text_edits} live={business.about_owner ?? null} />
        <SwitchRow
          label="More than one owner"
          detail={'The listing says "Meet the owners" instead of "Meet the owner".'}
          checked={!!form.multiple_owners}
          onChange={(next) => set("multiple_owners", next)}
        />
        <div className="flex flex-col gap-4 sm:flex-row">
          <FormField label="Facebook" {...editor.field("facebook_url")} value={form.facebook_url ?? ""} onChange={(e) => set("facebook_url", e.target.value)} normalize={normalizeFacebook} onNormalize={(v) => set("facebook_url", v)} className="flex-1" />
          <FormField label="Instagram" {...editor.field("instagram_url")} value={form.instagram_url ?? ""} onChange={(e) => set("instagram_url", e.target.value)} normalize={normalizeInstagram} onNormalize={(v) => set("instagram_url", v)} className="flex-1" />
          <FormField label="Yelp" {...editor.field("yelp_url")} value={form.yelp_url ?? ""} onChange={(e) => set("yelp_url", e.target.value)} normalize={normalizeUrl} onNormalize={(v) => set("yelp_url", v)} className="flex-1" />
        </div>

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Hours
        </p>
        <OptionalHoursEditor
          value={hoursForm}
          onChange={(next) => {
            // Backing out of "Add hours" leaves hours alone, exactly as if never touched.
            setHoursTouched(next !== null);
            setHoursForm(next);
            if (!next) setHoursErrors({});
          }}
          errors={hoursErrors}
          removable={!business.hours}
        />

        <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest pt-2">
          Timeline (admin can set regardless of tier)
        </p>
        {([1, 2, 3] as const).map((n) => (
          <div key={n} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <FormField
              label={`Timeline year ${n}`}
              {...editor.field(`timeline_year_${n}`)}
              value={(form[`timeline_year_${n}` as keyof AdminBusinessEditInput] as string) ?? ""}
              onChange={(e) => set(`timeline_year_${n}` as keyof AdminBusinessEditInput, e.target.value as never)}
              className="w-32"
            />
            <FormField
              label={`Timeline ${n} description`}
              {...editor.field(`timeline_description_${n}`)}
              value={(form[`timeline_description_${n}` as keyof AdminBusinessEditInput] as string) ?? ""}
              onChange={(e) =>
                set(`timeline_description_${n}` as keyof AdminBusinessEditInput, e.target.value as never)
              }
              className="flex-1"
            />
          </div>
          <ReviewedFieldHistory
            field={`timeline_description_${n}`}
            edits={business.text_edits}
            live={business[`timeline_description_${n}`] ?? null}
          />
          </div>
        ))}

        <button
          type="submit"
          disabled={editor.submitting}
          className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {editor.submitting ? "Saving..." : "Save changes"}
        </button>
      </form>

      <div className="bg-white border border-red-200 rounded-[16px] p-6 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-red-600 uppercase tracking-widest">Danger zone</p>
        <button
          type="button"
          onClick={handleDelete}
          className="self-start border border-red-300 text-red-600 rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] uppercase hover:bg-red-50 transition-colors cursor-pointer"
        >
          Delete business
        </button>
      </div>

      {confirm.dialog}
    </div>
  );
}
