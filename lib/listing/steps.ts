/**
 * The "Build your listing" wizard's steps (PLAN §10.3), in order, and how they relate to
 * the API's completeness checklist. Each step lives at /dashboard/listing/<key>.
 *
 * `business` (name, how customers find you, address) is collected at signup, so it sits
 * outside the numbered flow; review and the dashboard checklist link to it for later edits.
 * `timeline` is Premium-only and is left out of a Basic listing's flow.
 */
import type { CompletenessItem, OwnerListing } from "./types";

export const STEP_KEYS = [
  "business",
  "about",
  "owner",
  "categories",
  "contact",
  "hours",
  "links",
  "keywords",
  "timeline",
  "discount",
  "photos",
  "review",
] as const;

export type StepKey = (typeof STEP_KEYS)[number];

export interface StepInfo {
  key: StepKey;
  /** Name in the step list and the review summary. */
  label: string;
  /** Part of the numbered "Build your listing" flow. */
  inFlow: boolean;
  premiumOnly?: boolean;
  /** Completeness items this step completes. */
  completes: readonly string[];
}

export const STEPS: Readonly<Record<StepKey, StepInfo>> = {
  business: { key: "business", label: "Business and address", inFlow: false, completes: ["location"] },
  about: { key: "about", label: "About your business", inFlow: true, completes: ["basics"] },
  owner: { key: "owner", label: "Meet the owner", inFlow: true, completes: ["owner_story"] },
  categories: { key: "categories", label: "Categories", inFlow: true, completes: ["category"] },
  contact: { key: "contact", label: "Contact details", inFlow: true, completes: ["contact"] },
  hours: { key: "hours", label: "Hours", inFlow: true, completes: ["hours"] },
  links: { key: "links", label: "Website and social", inFlow: true, completes: ["links"] },
  keywords: { key: "keywords", label: "Keywords", inFlow: true, completes: ["keywords"] },
  timeline: { key: "timeline", label: "Timeline", inFlow: true, premiumOnly: true, completes: ["timeline"] },
  discount: { key: "discount", label: "Member discount", inFlow: true, completes: ["discount"] },
  photos: { key: "photos", label: "Photos", inFlow: true, completes: ["photos"] },
  review: { key: "review", label: "Review and submit", inFlow: true, completes: [] },
};

export function isStepKey(value: unknown): value is StepKey {
  return typeof value === "string" && (STEP_KEYS as readonly string[]).includes(value);
}

export function stepHref(key: StepKey): string {
  return `/dashboard/listing/${key}`;
}

type TierHolder = Pick<OwnerListing, "business_tier">;

/** The numbered steps this listing goes through. */
export function flowFor(listing: TierHolder): StepInfo[] {
  const premium = listing.business_tier === "premium";
  return STEP_KEYS.map((key) => STEPS[key]).filter((s) => s.inFlow && (premium || !s.premiumOnly));
}

/** "3 of 11" for a step in the flow; null for steps outside it. */
export function stepPosition(key: StepKey, listing: TierHolder): { index: number; total: number } | null {
  const flow = flowFor(listing);
  const i = flow.findIndex((s) => s.key === key);
  return i === -1 ? null : { index: i + 1, total: flow.length };
}

/**
 * Where Back and Continue go. Steps outside the flow (business, or timeline on Basic)
 * go back to the start and on to review, the summary page.
 */
export function neighbours(key: StepKey, listing: TierHolder): { prev: StepKey | null; next: StepKey | null } {
  const flow = flowFor(listing);
  const i = flow.findIndex((s) => s.key === key);
  if (i === -1) return { prev: null, next: "review" };
  return { prev: flow[i - 1]?.key ?? null, next: flow[i + 1]?.key ?? null };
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
 * Where "Continue setup" goes: the first step in the flow with something left to do, or
 * review when everything is done. Without completeness data, the start of the flow.
 */
export function nextUnfinishedStep(listing: Pick<OwnerListing, "business_tier" | "completeness">): StepKey {
  if (!listing.completeness) return "about";
  const candidates: StepKey[] = ["business", ...flowFor(listing).map((s) => s.key)];
  return candidates.find((key) => isStepDone(key, listing) === false) ?? "review";
}
