"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import PhotoSpot from "@/components/photos/PhotoSpot";
import PhotoSpotsProvider from "@/components/photos/PhotoSpotsProvider";
import { useToken } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business-dashboard";
import { PORTRAIT_SPOT } from "@/lib/photos/model";
import { isBuilding, stepPosition, wizardLinks, type StepKey } from "@/lib/listing/steps";
import { readOwnerListing } from "@/lib/listing/types";
import AboutQuestions from "../steps/AboutQuestions";
import BusinessStep from "../steps/BusinessStep";
import CategoriesStep from "../steps/CategoriesStep";
import ContactStep from "../steps/ContactStep";
import DiscountStep from "../steps/DiscountStep";
import HoursStep from "../steps/HoursStep";
import KeywordsStep from "../steps/KeywordsStep";
import MultipleOwnersSwitch from "../steps/MultipleOwnersSwitch";
import LinksStep from "../steps/LinksStep";
import PhotosStep from "../steps/PhotosStep";
import ReviewStep from "../steps/ReviewStep";
import TimelineStep from "../steps/TimelineStep";
import WritingStep from "../steps/WritingStep";
import StepFrame from "../ui/StepFrame";
import StepList from "./StepList";
import { useWizard, WizardContext, type WizardValue } from "./WizardContext";

/** Short questions while the listing is being built; what they wrote, in one box, after that. */
function AboutStep() {
  const { listing } = useWizard();
  // Decided once: saving the answers fills in the description just before moving on.
  const [short] = useState(
    () => isBuilding(listing) || (!listing.description?.trim() && !listing.text_edits.description)
  );
  if (short) return <AboutQuestions />;
  return (
    <WritingStep
      name="description"
      label="About your business"
      placeholder={"• What you sell or offer\n• Who your customers are\n• What makes you different"}
    />
  );
}

function OwnerStep() {
  return (
    <div className="flex flex-col gap-6">
      <PhotoSpot spot={PORTRAIT_SPOT} headingLevel={2} />
      <MultipleOwnersSwitch />
      <WritingStep
        name="about_owner"
        label="Meet the owner"
        placeholder="I started my business because…"
        maxLength={3000}
        rows={6}
      />
    </div>
  );
}

/** Steps with photo spots (PLAN §13) share the owner's photos, loaded once per step. */
function withPhotoSpots(Screen: ComponentType): ComponentType {
  function WithPhotoSpots() {
    const { listing } = useWizard();
    return (
      <PhotoSpotsProvider slug={listing.slug} premium={listing.business_tier === "premium"}>
        <Screen />
      </PhotoSpotsProvider>
    );
  }
  return WithPhotoSpots;
}

/** Each step's heading, the line under it, and its screen (copy from the signup walkthrough). */
/**
 * `signUp` replaces the subtitle while the listing is being built. Those lines share one voice
 * with the account and plan screens (BusinessSignupFlow): warm and a little cheeky, no puns.
 * One light line a step, and anything the owner needs to know still said plainly after it.
 */
const SCREENS: Record<StepKey, { title: string; subtitle?: string; signUp?: string; Screen: ComponentType }> = {
  business: {
    title: "Business and address",
    subtitle: "Your business name, and how customers find you.",
    signUp: "", // no line here, as on the same step in BusinessSignupFlow
    Screen: BusinessStep,
  },
  about: {
    title: "Tell us about your business",
    subtitle: "A couple sentences for each totally works. We'll polish the wording.",
    signUp: "Talk to us like we just walked into your shop. A couple sentences for each totally works, and we'll polish the wording.",
    Screen: AboutStep,
  },
  owner: {
    title: "Meet the owner",
    subtitle:
      "Who are you, and why did you start the business? A few sentences in your own words, or bullet points. We'll shape it into a story shoppers can connect with.",
    Screen: withPhotoSpots(OwnerStep),
  },
  categories: {
    title: "What kind of business is it?",
    subtitle: "Pick up to three. The first one you pick shows on your listing card.",
    signUp: "We know, you do a little of everything. Pick up to three, and the first one is your main category.",
    Screen: CategoriesStep,
  },
  contact: {
    title: "How can customers reach you?",
    subtitle: "Choose what appears on your listing.",
    Screen: ContactStep,
  },
  hours: { title: "When are you open?", Screen: HoursStep },
  links: {
    title: "Where are you online?",
    signUp: "Share whatever you have. We promise not to scroll all the way back to 2014.",
    Screen: LinksStep,
  },
  keywords: {
    title: "Keywords",
    subtitle:
      "We'll set up your keywords so customers can find you when they search for what you sell or offer. If there are words you know you want, add them here. You can add, remove or edit them anytime from your dashboard.",
    Screen: KeywordsStep,
  },
  timeline: {
    title: "Your story in three moments",
    subtitle: "Optional. Up to three milestones, each with a year and a short description. Shown on Premium listings.",
    Screen: withPhotoSpots(TimelineStep),
  },
  discount: {
    title: "What would you like to offer?",
    subtitle: "Check Local First members see this on your listing.",
    Screen: DiscountStep,
  },
  photos: {
    title: "Add your photos",
    subtitle: "This is your listing. Add each photo right where it goes. We review them before they go live.",
    signUp: "This is the fun part. Add each photo right where it goes, and we'll look them over before they go live.",
    Screen: withPhotoSpots(PhotosStep),
  },
  review: {
    title: "Submit your listing",
    subtitle: "You can change anything later from your dashboard.",
    Screen: ReviewStep,
  },
};

/**
 * "Build your listing" (/dashboard/listing/<step>): one task per screen, saved on Continue.
 * Reads the listing from the dashboard's BusinessProvider and refreshes it after each
 * save, so the checklist, the step list and later steps always show what was saved.
 */
export default function ListingWizard({ step }: { step: StepKey }) {
  const router = useRouter();
  const token = useToken();
  const { business, setBusiness } = useBusiness();
  // RequireAuth (dashboard layout) only renders this once signed in.
  if (!token) return null;

  const listing = readOwnerListing(business);
  const { back, next } = wizardLinks(step, listing);

  async function refresh() {
    if (token) setBusiness(await getMyBusiness(token));
  }

  async function finish() {
    if (!token) return;
    const fresh = await getMyBusiness(token);
    setBusiness(fresh);
    // From the saved listing, so a step that finished it goes on to the plan.
    router.push(wizardLinks(step, readOwnerListing(fresh)).next);
  }

  const value: WizardValue = {
    listing,
    token,
    step,
    nextHref: next,
    backHref: back,
    refresh,
    finish,
  };
  const { Screen, ...heading } = SCREENS[step];
  const submitted = step === "review" && listing.status === "pending" && !!listing.listing_submitted_at;
  const building = isBuilding(listing);
  // The "one button" line only once nothing is left to do: the same screen also lists what's missing.
  const allDone = building && listing.completeness?.ready_to_submit === true && listing.billing_status !== "awaiting_payment";
  const title = submitted ? `You did it! ${listing.name} is in.` : heading.title;
  const subtitle = submitted
    ? undefined
    : step === "review" && allDone
      ? `One button between you and people who are already dedicated to shopping local. ${heading.subtitle}`
      : ((building ? heading.signUp : undefined) ?? heading.subtitle);

  return (
    <WizardContext.Provider value={value}>
      {/* The photos step is the listing itself, so it gets the room a listing needs. */}
      <div className={`${step === "photos" ? "max-w-[1200px]" : "max-w-[680px]"} mx-auto w-full flex flex-col gap-6`}>
        {/* Stacked on phones, so the note doesn't wrap beside the link. */}
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <Link href="/dashboard" className="font-body text-[13px] text-[#596155] hover:text-[#423926]">
            ← Dashboard
          </Link>
          <p className="font-body text-[12px] text-[#596155]">Your progress is saved as you continue.</p>
        </div>
        <div className={`bg-white border border-[#dbe0d9] rounded-[20px] ${step === "photos" ? "p-4 sm:p-8" : "px-5 py-7 sm:p-12"}`}>
          {/* key: each step starts with fresh form state from the latest listing. */}
          <StepFrame
            phase={building ? "Sign up" : "Your listing"}
            position={stepPosition(step, listing)}
            title={title}
            subtitle={subtitle}
            stepKey={step}
          >
            <Screen key={step} />
          </StepFrame>
        </div>
        <StepList current={step} listing={listing} />
      </div>
    </WizardContext.Provider>
  );
}
