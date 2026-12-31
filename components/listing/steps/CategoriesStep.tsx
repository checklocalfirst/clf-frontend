"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { createDiscount, createServices, getMyCategories, getMyDiscounts, updateDiscount, type Discount } from "@/lib/business-dashboard";
import { getCategories, type Category } from "@/lib/directory";
import { allBrands, EMPTY_BRANDS } from "@/lib/listing/brandList";
import { isStandardOffer, offerInput, offerProblem, STANDARD_OFFER } from "@/lib/listing/offer";
import { linkChoice, loadLocalLinks, saveLocalLinks, type LocalLinksData, type LinkChoice } from "@/lib/listing/localLinks";
import { updateListingCategories } from "@/lib/listing/owner";
import { isBuilding } from "@/lib/listing/steps";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import BrandList from "../BrandList";
import CategoryPicker, { categoryLimit, type CategoryChoice } from "../CategoryPicker";
import LocalLinks from "../LocalLinks";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

const FIELDS = {
  category_ids: { label: "Categories", id: "categories_category_ids" },
  primary_category_id: { label: "Shown on your listing card", id: "categories_primary_category_id" },
  offer: { label: "Your member discount", id: "categories_offer" },
};

const OFFER_EXAMPLES = ["$5 off your first visit", "Free cookie with a purchase over $25", "15% off your first service"];

/** Replaces the starter offer's WELCOME10, which only suits 10% off. */
const OFFER_CODE = "WELCOME";

/**
 * At least one category (a listing can't be approved without one), up to three; an older
 * listing with more may keep them, swap or drop some, but not add more (categoryLimit).
 *
 * While the listing is being built it also asks for the member discount, in the owner's own
 * words (left blank, it's the starter offer signup gives everyone, 10% off one item), and
 * for the brands a shop carries, which become search keywords, and for links to other
 * Check Local First businesses.
 */
export default function CategoriesStep() {
  const { listing, token, backHref, finish } = useWizard();
  const all = useApiResource<Category[]>(() => getCategories());
  const mine = useApiResource<Category[]>((t) => getMyCategories(t, listing.slug), [listing.slug]);
  const [choice, setChoice] = useState<CategoryChoice | null>(null);
  const building = isBuilding(listing);
  const offers = useApiResource<Discount[]>(
    (t) => (building ? getMyDiscounts(t, listing.slug) : Promise.resolve([])),
    [listing.slug]
  );
  const [typedOffer, setOffer] = useState<string | null>(null);
  const [brands, setBrands] = useState(EMPTY_BRANDS);
  // Optional: if these can't be loaded, the step works without them.
  const links = useApiResource<LocalLinksData | null>(
    (t) => (building ? loadLocalLinks(t, listing.slug) : Promise.resolve(null)),
    [listing.slug]
  );
  const [pickedLinks, setLinks] = useState<LinkChoice | null>(null);
  const form = useFormSubmit({ fields: FIELDS });

  const currentOffer = offers.data?.find((d) => d.active) ?? offers.data?.[0] ?? null;
  const ownOffer = currentOffer && !isStandardOffer(currentOffer) ? currentOffer : null;
  const offer = typedOffer ?? ownOffer?.description ?? "";
  const offerChanged = offer.trim() !== ownOffer?.description;

  function offerProblems(): Record<string, string> {
    const problem = building && offerChanged ? offerProblem(offer) : null;
    return problem ? { offer: problem } : {};
  }

  async function saveOffer() {
    if (!building || !offerChanged) return;
    if (!offer.trim()) {
      if (ownOffer) await updateDiscount(token, listing.slug, ownOffer.id, STANDARD_OFFER);
      else if (!currentOffer) await createDiscount(token, listing.slug, STANDARD_OFFER);
      return;
    }
    const input = { ...offerInput(offer), active: true };
    if (ownOffer) await updateDiscount(token, listing.slug, ownOffer.id, input);
    else if (currentOffer) await updateDiscount(token, listing.slug, currentOffer.id, { ...input, code: OFFER_CODE });
    else await createDiscount(token, listing.slug, { ...input, code: OFFER_CODE });
  }

  // Start from the saved categories once they arrive (derived during render, not in an effect).
  if (choice === null && mine.data) {
    const ids = mine.data.map((c) => c.id);
    const primary = listing.primary_category_id;
    setChoice({ ids, primaryId: primary !== null && ids.includes(primary) ? primary : ids[0] ?? null });
  }

  const submit = form.handleSubmit(async () => {
    const problems = offerProblems();
    if (!choice || choice.ids.length === 0 || choice.primaryId === null) {
      throw ApiError.validation({ category_ids: "Choose at least one category.", ...problems });
    }
    if (Object.keys(problems).length > 0) throw ApiError.validation(problems);
    // These first: a saved category marks this step as done.
    await saveOffer();
    const brandsToSave = allBrands(brands);
    if (building && brandsToSave.length > 0) await createServices(token, listing.slug, { names: brandsToSave, category_id: choice.primaryId });
    if (links.data && pickedLinks) await saveLocalLinks(token, listing.slug, links.data, pickedLinks);
    await updateListingCategories(token, listing.slug, {
      category_ids: choice.ids,
      primary_category_id: choice.primaryId,
    });
    await finish();
  });

  const loadError = all.error ?? mine.error ?? offers.error;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {loadError && <p className="font-body text-[14px] text-red-600">{loadError}</p>}
      {choice && all.data && offers.data ? (
        <CategoryPicker
          idPrefix="categories_"
          categories={all.data}
          value={choice}
          onChange={setChoice}
          error={form.errors.fields.category_ids}
          onInput={() => form.clearFieldError("category_ids")}
          limit={categoryLimit(mine.data?.length ?? 0)}
          // New owners: the first pick is the one on the card. Later it can be changed.
          choosePrimary={!building}
        />
      ) : (
        !loadError && <p className="font-body text-[14px] text-[#596155]">Loading categories…</p>
      )}
      {building && offers.data && <BrandList value={brands} onChange={setBrands} />}
      {building && offers.data && links.data && (
        <LocalLinks data={links.data} value={pickedLinks ?? linkChoice(links.data)} onChange={setLinks} />
      )}
      {building && offers.data && (
        <section aria-labelledby="member-discount" className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
          <div className="flex flex-col gap-1">
            <h2 id="member-discount" className="font-display font-bold text-[16px] text-[#423926]">
              Your member discount
            </h2>
            <p className="font-body text-[13px] text-[#596155]">
              An exclusive offer for Check Local First members. It gives them a little nudge to come in, and your
              dashboard shows each time a member claims it, so you can measure what&apos;s bringing people in.
            </p>
          </div>
          <FormField
            label="What would you like to offer? (optional)"
            {...form.field("offer")}
            maxLength={500}
            value={offer}
            onChange={(e) => setOffer(e.target.value)}
          />
          <div className="font-body text-[13px] text-[#596155] flex flex-col gap-1">
            <p className="font-semibold">Examples</p>
            <ul className="list-disc pl-5 flex flex-col gap-1">
              {OFFER_EXAMPLES.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
          <p className="font-body text-[13px] text-[#596155]">
            If you leave this blank, your offer will be 10% off any one item. You can update it anytime from your
            dashboard.
          </p>
        </section>
      )}
      <StepActions
        label="Continue"
        busy={form.submitting}
        disabled={!choice || choice.ids.length === 0 || !offers.data}
        backHref={backHref}
      />
    </form>
  );
}
