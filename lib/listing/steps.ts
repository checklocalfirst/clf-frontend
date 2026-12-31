/**
 * The parts of a listing, each at /dashboard/listing/<key>, and how they relate to the API's
 * completeness checklist.
 *
 * Five are the short flow a new owner goes through (Tessa, Dec 2026: anything that feels long
 * loses people). It shares one count with signup: account, business, links, about,
 * categories, photos, plan, submit. While a listing is being built, "about" also asks for
 * Meet the owner and "categories" for the member discount, and signup's business step asks
 * for the hours: they're all needed, without looking like more steps. The rest are for
 * editing one part later: our team sets up `keywords`, and `timeline` is Premium-only.
 */
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import type { CompletenessItem, OwnerListing } from "./types";

/** In the order they're asked for; keywords and the timeline come after. */
export const STEP_KEYS = [
  "business",
  "contact",
  "hours",
  "links",
  "about",
  "owner",
  "categories",
  "discount",
  "photos",
  "keywords",
  "timeline",
  "review",
] as const;

export type StepKey = (typeof STEP_KEYS)[number];

export interface StepInfo {
  key: StepKey;
  /** Name in the step list and the review summary. */
  label: string;
  /** Part of the numbered flow. */
  inFlow: boolean;
  premiumOnly?: boolean;
  /** Completeness items this step completes. */
  completes: readonly string[];
}

export const STEPS: Readonly<Record<StepKey, StepInfo>> = {
  links: { key: "links", label: "Website and social", inFlow: true, completes: ["links"] },
  about: { key: "about", label: "About your business", inFlow: true, completes: ["basics"] },
  categories: { key: "categories", label: "Categories", inFlow: true, completes: ["category"] },
  photos: { key: "photos", label: "Photos", inFlow: true, completes: ["photos"] },
  review: { key: "review", label: "Submit", inFlow: true, completes: [] },
  business: { key: "business", label: "Business and address", inFlow: false, completes: ["location"] },
  contact: { key: "contact", label: "Contact details", inFlow: false, completes: ["contact"] },
  owner: { key: "owner", label: "Meet the owner", inFlow: false, completes: ["owner_story"] },
  hours: { key: "hours", label: "Hours", inFlow: false, completes: ["hours"] },
  discount: { key: "discount", label: "Member discount", inFlow: false, completes: ["discount"] },
  keywords: { key: "keywords", label: "Keywords", inFlow: false, completes: ["keywords"] },
  timeline: { key: "timeline", label: "Timeline", inFlow: false, premiumOnly: true, completes: ["timeline"] },
};

export function isStepKey(value: unknown): value is StepKey {
  return typeof value === "string" && (STEP_KEYS as readonly string[]).includes(value);
}

export function stepHref(key: StepKey): string {
  return `/dashboard/listing/${key}`;
}

/** Signup's one count: account 1, business 2, the first four steps here 3 to 6, plan 7, submit 8. */
export const SIGNUP_TOTAL = 8;
export const PLAN_POSITION = 7;
const FIRST_STEP_POSITION = 3;

type TierHolder = Pick<OwnerListing, "business_tier">;
type StageHolder = Pick<OwnerListing, "status" | "listing_submitted_at">;

export const FLOW: readonly StepInfo[] = STEP_KEYS.map((key) => STEPS[key]).filter((s) => s.inFlow);

/** Every part this listing has, in order. */
export function stepsFor(listing: TierHolder): StepInfo[] {
  const premium = listing.business_tier === "premium";
  return STEP_KEYS.map((key) => STEPS[key]).filter((s) => premium || !s.premiumOnly);
}

/** Still being built for the first time: not submitted yet. */
export function isBuilding(listing: StageHolder): boolean {
  return listing.status === "pending" && !listing.listing_submitted_at;
}

/** "3 of 8" while a new listing is being built; null for the extras and for later edits. */
export function stepPosition(key: StepKey, listing: StageHolder): { index: number; total: number } | null {
  const i = FLOW.findIndex((s) => s.key === key);
  if (i === -1 || !isBuilding(listing)) return null;
  return { index: key === "review" ? SIGNUP_TOTAL : FIRST_STEP_POSITION + i, total: SIGNUP_TOTAL };
}

/**
 * Where Back and Continue go. While a new listing is being built, along the flow, with the
 * plan before submitting if it hasn't been picked. Any other edit goes back to the dashboard.
 */
export function wizardLinks(
  key: StepKey,
  listing: StageHolder & Pick<OwnerListing, "billing_status" | "completeness">
): { back: string | null; next: string } {
  const i = FLOW.findIndex((s) => s.key === key);
  if (!isBuilding(listing) || i === -1) return { back: null, next: "/dashboard" };
  const back = i > 0 ? stepHref(FLOW[i - 1].key) : null;
  const needsPlan = listing.billing_status === "awaiting_payment" && isListingReady(listing);
  if (key === "photos" && needsPlan) return { back, next: BUSINESS_SIGNUP_HREF };
  return { back, next: stepHref(FLOW[i + 1]?.key ?? "review") };
}

/** Optional to the API, but our team can't put a listing up without them (Tessa, Dec 2026). */
const ALSO_NEEDED: readonly string[] = ["owner_story", "hours"];

/** What the owner still has to fill in before submitting. */
export function neededItems(listing: Pick<OwnerListing, "completeness">): CompletenessItem[] {
  return (listing.completeness?.items ?? []).filter(
    (item) => !item.done && item.state !== "pending_review" && (item.required || ALSO_NEEDED.includes(item.key))
  );
}

/** Everything is filled in; the plan may still be to pick. */
export function isListingReady(listing: Pick<OwnerListing, "completeness">): boolean {
  return listing.completeness?.ready_to_submit === true && neededItems(listing).length === 0;
}

/**
 * A new listing with parts still to fill in: the plan and card wait until it's built
 * (Tessa, Dec 2026), so every way to the plan leads to the next part instead.
 */
export function buildFirst(
  listing: StageHolder & Pick<OwnerListing, "business_tier" | "completeness" | "text_review_required">
): string | null {
  if (!listing.completeness || !isBuilding(listing) || listing.text_review_required || isListingReady(listing)) return null;
  return stepHref(nextUnfinishedStep(listing));
}

export interface BuildPart {
  label: string;
  done: boolean;
  /** Null when there's nowhere to go: the account, and the plan until the rest is done. */
  href: string | null;
  /** The pages this part covers, to mark the one on screen. */
  steps: readonly StepKey[];
  /** Pages inside this part that are edited on their own. */
  more?: readonly StepInfo[];
  note?: string;
}

/** Signup's eight steps, in order, with what's done: the list under a listing being built. */
export function buildParts(listing: Pick<OwnerListing, "completeness" | "billing_status">): BuildPart[] {
  const done = (...keys: StepKey[]) => keys.every((key) => isStepDone(key, listing) !== false);
  const part = (label: string, steps: StepKey[]): BuildPart => ({ label, done: done(...steps), href: stepHref(steps[0]), steps });
  const hasLinks = isStepDone("links", listing) === true;
  const hasPhotos = isStepDone("photos", listing) === true;
  const hasPlan = listing.billing_status !== "awaiting_payment";
  const planOpen = !hasPlan && isListingReady(listing);
  return [
    { label: "Your account", done: true, href: null, steps: [] },
    { ...part("Business, address and hours", ["business", "hours", "contact"]), more: [STEPS.business, STEPS.hours, STEPS.contact] },
    { ...part("Website and social", ["links"]), done: hasLinks, note: hasLinks ? undefined : "Optional" },
    part("About you and your business", ["about", "owner"]),
    part("Category and member discount", ["categories", "discount"]),
    { ...part("Photos", ["photos"]), done: hasPhotos },
    { label: "Plan and card", done: hasPlan, href: planOpen ? BUSINESS_SIGNUP_HREF : null, steps: [], note: hasPlan || planOpen ? undefined : "After the steps above" },
    { label: "Submit", done: false, href: stepHref("review"), steps: ["review"] },
  ];
}

/** Which step fixes a completeness item. */
export function stepForItem(item: Pick<CompletenessItem, "key" | "href">): StepKey {
  const owner = STEP_KEYS.find((key) => STEPS[key].completes.includes(item.key));
  if (owner) return owner;
  // An item this website doesn't know yet: trust the API's link if it names a step.
  const fromHref = item.href.match(/^\/dashboard\/listing\/([a-z_]+)$/)?.[1];
  return isStepKey(fromHref) ? fromHref : "review";
}

/** True when every completeness item this step covers is done (or waiting for review). */
export function isStepDone(key: StepKey, listing: Pick<OwnerListing, "completeness">): boolean | null {
  const items = listing.completeness?.items;
  if (!items) return null;
  const mine = items.filter((item) => STEPS[key].completes.includes(item.key));
  if (mine.length === 0) return null;
  return mine.every((item) => item.done || item.state === "pending_review");
}

/**
 * Where "Continue setup" goes: the first part with something left to do, or review when
 * nothing is. Links are optional and asked first, so they only count while the description
 * after them is still missing: an owner who skipped them isn't sent back.
 */
export function nextUnfinishedStep(listing: Pick<OwnerListing, "business_tier" | "completeness">): StepKey {
  if (!listing.completeness) return "links";
  const unfinished = (key: StepKey) => isStepDone(key, listing) === false;
  const candidates: StepKey[] = ["links", "about", "owner", "categories", "business", "hours", "contact", "photos"];
  return candidates.find((key) => unfinished(key) && (key !== "links" || unfinished("about"))) ?? "review";
}

export interface NextAction {
  title: string;
  cta: string;
  href: string;
}

const NEXT_TITLES: Partial<Record<StepKey, string>> = {
  links: "Tell us where you are online",
  about: "Tell us about your business",
  owner: "Add your Meet the owner story",
  categories: "Pick your category",
  business: "Add your address",
  hours: "Add your hours",
  contact: "Add your contact details",
};

/**
 * The one thing to do next on a listing that isn't live yet, for the dashboard home; null
 * when it's our turn. Photos don't stop an owner submitting, so they come after that.
 */
export function nextAction(
  listing: StageHolder & Pick<OwnerListing, "business_tier" | "completeness" | "billing_status">
): NextAction | null {
  const step = nextUnfinishedStep(listing);
  const title = NEXT_TITLES[step];
  if (title) return { title, cta: "Keep going", href: stepHref(step) };
  if (listing.billing_status === "awaiting_payment") return { title: "Pick your plan", cta: "Choose a plan", href: BUSINESS_SIGNUP_HREF };
  if (!listing.listing_submitted_at) return { title: "Submit your listing", cta: "Review and submit", href: stepHref("review") };
  if (step === "photos") return { title: "Add your photos", cta: "Add photos", href: stepHref("photos") };
  return null;
}
