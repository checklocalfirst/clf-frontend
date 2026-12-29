"use client";

import { useState } from "react";
import ListingSections, { type ListingSectionsProps } from "@/app/businesses/[slug]/_components/ListingSections";
import { notShownYet } from "@/lib/listing/photoPreview";
import type { PhotoSpot } from "@/lib/photos/model";
import ListingFrame, { type FrameScreen } from "./ListingFrame";

const SCREENS: { value: FrameScreen; label: string }[] = [
  { value: "computer", label: "Computer" },
  { value: "phone", label: "Phone" },
];

const startsOnPhone = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 767px)").matches;

/**
 * "How it will look": the real listing (the public page's own sections) with the photos
 * given, as a computer or a phone shows it, scrolled to the photo being added.
 */
export default function ListingPhotoPreview({
  spot,
  showing,
  adding,
  ...sections
}: Omit<ListingSectionsProps, "afterHero"> & {
  /** The place being filled, to say when the listing doesn't show it yet. */
  spot: PhotoSpot;
  /** The URL of the photo to scroll to. */
  showing: string | null;
  /** A photo has been picked but not added yet. */
  adding: boolean;
}) {
  const [screen, setScreen] = useState<FrameScreen>(() => (startsOnPhone() ? "phone" : "computer"));
  const hidden = notShownYet(sections.listing, spot);
  return (
    <section aria-label="How it will look on the listing" className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-body text-[13px] font-semibold text-[#423926]">
          {adding ? "How it will look" : "How it looks now"}
        </p>
        <div role="group" aria-label="Screen" className="flex overflow-hidden rounded-[8px] border border-[#dbe0d9]">
          {SCREENS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={screen === value}
              onClick={() => setScreen(value)}
              className={`px-3 py-[5px] font-display text-[11px] font-bold uppercase transition-colors cursor-pointer ${
                screen === value ? "bg-[#2c4a34] text-white" : "bg-white text-[#596155] hover:text-[#253022]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {hidden && <p className="font-body text-[12px] text-amber-800">{hidden}</p>}
      <div className="overflow-hidden rounded-[12px] border border-[#dbe0d9]">
        <ListingFrame screen={screen} showing={showing} title="Preview of the listing">
          <ListingSections {...sections} />
        </ListingFrame>
      </div>
    </section>
  );
}
