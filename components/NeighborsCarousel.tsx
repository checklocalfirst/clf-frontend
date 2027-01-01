"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import ScrollArrow from "@/components/ScrollArrow";
import { SECONDARY_BUTTON, SectionHeading } from "@/components/membership/sections";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { mixNeighbors, readSeenNeighbors, rememberNeighbors } from "@/lib/neighborMix";
import { useAutoscroll } from "@/lib/useAutoscroll";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { useScrollOverflow } from "@/lib/useScrollOverflow";
import { searchHref } from "@/lib/search/paging";

/** The row's gap-6, in pixels. */
const CARD_GAP = 24;

interface Business {
  category: string;
  name: string;
  /** The owner's own location line, else "Reno, NV" or "Online"; null when there's nothing to show. */
  place: string | null;
  /** The business's main photo (with its blur preview), or null for the placeholder. */
  photo: CardPhoto | null;
  href: string;
  /** From the business's `has_photos_in_review`: picks the placeholder's wording. */
  photosInReview?: boolean;
}

/**
 * The row's "<" / ">" buttons: each disabled at its end, and none at all when every card
 * already fits (one or two businesses), since they would do nothing.
 */
function RowArrows({
  row,
  onScroll,
}: {
  row: RefObject<HTMLDivElement | null>;
  /** An arrow is about to scroll the row: the autoscroll steps aside. */
  onScroll: () => void;
}) {
  // Most visits have more neighbours than fit, so start with arrows rather than pop them in.
  const { canScrollLeft, canScrollRight } = useScrollOverflow(row, { canScrollLeft: false, canScrollRight: true });
  const reducedMotion = usePrefersReducedMotion();
  if (!canScrollLeft && !canScrollRight) return null;

  function scroll(direction: 1 | -1) {
    onScroll();
    const card = row.current?.firstElementChild?.clientWidth ?? 0;
    row.current?.scrollBy({ left: direction * (card + CARD_GAP), behavior: reducedMotion ? "auto" : "smooth" });
  }
  return (
    <>
      <ScrollArrow direction="left" label="Previous businesses" disabled={!canScrollLeft} onClick={() => scroll(-1)} />
      <ScrollArrow direction="right" label="More businesses" disabled={!canScrollRight} onClick={() => scroll(1)} />
    </>
  );
}

const noChanges = () => () => {};

/**
 * The businesses in this visit's own order. The page is cached and shared by everyone, so
 * the browser does the mixing: the server and the first render keep the given order.
 */
function useMixedBusinesses(businesses: Business[]): Business[] {
  const inBrowser = useSyncExternalStore(noChanges, () => true, () => false);
  const [mixed] = useState(() => mixNeighbors(businesses, readSeenNeighbors()));
  useEffect(() => rememberNeighbors(mixed), [mixed]);
  return inBrowser ? mixed : businesses;
}

/** A row of businesses that moves along by itself, in a new mix on every visit (Tessa, Dec 2026). */
export default function NeighborsCarousel({ heading, intro, businesses: given }: { heading: string; intro: string; businesses: Business[] }) {
  const businesses = useMixedBusinesses(given);
  const row = useRef<HTMLDivElement>(null);
  const { areaProps, rowProps, pauseThenResume } = useAutoscroll(row);

  return (
    <section {...areaProps} className="bg-cream-muted py-14 md:py-20">
      <div className="px-5 md:px-10">
        <SectionHeading title={heading}>{intro}</SectionHeading>
      </div>
      {/* Edge to edge, so cards slide in from the side of the screen. */}
      <div
        ref={row}
        {...rowProps}
        // Centred when every card fits; "safe" keeps a row that overflows starting at the left.
        className="mt-9 md:mt-14 flex justify-center-safe gap-6 overflow-x-auto px-5 md:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {businesses.map((b) => (
          <Link key={b.href} href={b.href} className="group flex w-[240px] md:w-[320px] flex-shrink-0 flex-col gap-3">
            <span className="relative block aspect-square overflow-hidden rounded-[12px] bg-warm-gray">
              {b.photo ? (
                <StoredPhoto photo={b.photo} alt="" sizes="(min-width: 768px) 320px, 240px" />
              ) : (
                <ListingPhotoPlaceholder listing={{ has_photos_in_review: b.photosInReview }} />
              )}
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-display font-bold text-[18px] md:text-[20px] leading-[1.3] text-brown underline decoration-transparent group-hover:decoration-current">
                {b.name}
              </span>
              <span className="accent-type text-[14px] md:text-[15px] text-terracotta-ink">{b.category}</span>
              {b.place && <span className="font-body text-[15px] md:text-[16px] text-brown">{b.place}</span>}
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-8 md:mt-10 flex items-center justify-center gap-3 px-5">
        <RowArrows row={row} onScroll={pauseThenResume} />
        <Link href={searchHref({ all: true })} className={`ml-2 ${SECONDARY_BUTTON}`}>
          See everyone
        </Link>
      </div>
    </section>
  );
}
