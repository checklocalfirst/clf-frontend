"use client";

import { useState } from "react";
import ListingSections, { type ListingSectionsProps, type ListingSlots } from "@/app/businesses/[slug]/_components/ListingSections";
import { FEATURE_SPOT, LOGO_SPOT, MAIN_SPOT, milestoneSpot, PORTRAIT_SPOT, spotKey, type SingleSpot } from "@/lib/photos/model";
import { useIgnoreStrayFileDrops } from "@/lib/photos/usePhotoDrop";
import { useMediaQuery } from "@/lib/useMediaQuery";
import ListingFrame, { type FrameScreen } from "../ListingFrame";
import ScreenSwitch from "../ScreenSwitch";
import type { PhotoEditing } from "./photoEditing";
import { GallerySlot, PhotoSlot } from "./PhotoSlot";

/**
 * The listing itself as the page for adding photos (Tessa, Dec 2026): the public page's own
 * sections, with a "Drag logo here, or browse" box exactly where each missing photo goes and
 * the same box on top of each one that's there. Nothing else to learn, and what people see is
 * what they get.
 */
export default function EditableListing({ editing, examples = false, ...sections }: Omit<ListingSectionsProps, "photos" | "slots" | "afterHero"> & {
  editing: PhotoEditing;
  /** Show what a good photo looks like in the places still empty. */
  examples?: boolean;
}) {
  useIgnoreStrayFileDrops();
  // On a small window the computer layout would shrink too far to read.
  const small = useMediaQuery("(max-width: 1023px)");
  const [picked, setPicked] = useState<FrameScreen | null>(null);
  const screen = picked ?? (small ? "phone" : "computer");

  // Each place shows once: only in the layout of the screen being drawn.
  const only = (where: FrameScreen, spot: SingleSpot) => (where === screen ? <PhotoSlot editing={editing} examples={examples} spot={spot} /> : null);
  const slots: ListingSlots = {
    mainPhoto: editing.at(MAIN_SPOT).photo?.card ?? null,
    main: <PhotoSlot editing={editing} examples={examples} spot={MAIN_SPOT} sizes="100vw" />,
    logo: (where) => only(where, LOGO_SPOT),
    feature: only("computer", FEATURE_SPOT),
    gallery: <GallerySlot editing={editing} examples={examples} lead={only("phone", FEATURE_SPOT)} />,
    portrait: (where) => only(where, PORTRAIT_SPOT),
    timeline: (where, slot) => only(where, milestoneSpot(slot)),
  };

  // Links here from elsewhere name a place: /dashboard/photos#spot-main.
  const [jumpTo] = useState(() => {
    const key = typeof window === "undefined" ? "" : window.location.hash.replace(/^#spot-/, "");
    return [LOGO_SPOT, MAIN_SPOT, FEATURE_SPOT, PORTRAIT_SPOT, ...([1, 2, 3] as const).map(milestoneSpot)].some((s) => spotKey(s) === key) || key === "gallery" ? `[data-spot="${key}"]` : null;
  });

  return (
    <section aria-label="Your photos on the listing" className="flex min-w-0 flex-col gap-3">
      <div className="flex justify-end">
        <ScreenSwitch screen={screen} onChange={setPicked} />
      </div>
      <div className="overflow-hidden rounded-[12px] border border-[#dbe0d9]">
        <ListingFrame screen={screen} fit="page" jumpTo={jumpTo} title="Your listing, with a place for each photo">
          <ListingSections {...sections} photos={[]} slots={slots} />
        </ListingFrame>
      </div>
    </section>
  );
}
