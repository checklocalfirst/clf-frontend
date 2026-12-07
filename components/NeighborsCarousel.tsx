"use client";

import Link from "next/link";
import { useRef, type RefObject } from "react";
import ScrollArrow from "@/components/ScrollArrow";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { useScrollOverflow } from "@/lib/useScrollOverflow";

interface Business {
  category: string;
  name: string;
  /** "Reno, NV" or "Online"; null when there's nothing to show (lib/listing/address.ts). */
  neighborhood: string | null;
  addressLabel?: string | null;
  description?: string | null;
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
  step,
  size = "md",
}: {
  row: RefObject<HTMLDivElement | null>;
  /** How far one click scrolls: about one card. */
  step: number;
  size?: "sm" | "md";
}) {
  // Most visits have more neighbours than fit, so start with arrows rather than pop them in.
  const { canScrollLeft, canScrollRight } = useScrollOverflow(row, { canScrollLeft: false, canScrollRight: true });
  const reducedMotion = usePrefersReducedMotion();
  if (!canScrollLeft && !canScrollRight) return null;

  function scroll(dir: "left" | "right") {
    row.current?.scrollBy({ left: dir === "right" ? step : -step, behavior: reducedMotion ? "auto" : "smooth" });
  }
  return (
    <>
      <ScrollArrow direction="left" label="Previous businesses" size={size} disabled={!canScrollLeft} onClick={() => scroll("left")} />
      <ScrollArrow direction="right" label="More businesses" size={size} disabled={!canScrollRight} onClick={() => scroll("right")} />
    </>
  );
}

export default function NeighborsCarousel({ businesses }: { businesses: Business[] }) {
  const desktopRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);

  return (
    <>
      {/* ── Mobile ── */}
      <section className="md:hidden bg-[#faf6e9] flex flex-col gap-[22px] pt-[52px] pb-[56px]">
        <div className="flex items-center justify-between px-5">
          <h2 className="font-display font-bold text-[17px] text-[#253022] tracking-[0.5px] uppercase">Meet Your Neighbors</h2>
          <div className="flex items-center gap-2">
            <RowArrows row={mobileRef} step={220} size="sm" />
            <Link
              href="/search"
              className="ml-1 font-display font-bold text-[9px] text-[#596155] tracking-[1.8px] uppercase underline"
            >
              View all
            </Link>
          </div>
        </div>
        <div
          ref={mobileRef}
          className="flex justify-center-safe gap-[12px] overflow-x-auto pl-[20px] pr-[20px] pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {businesses.map((b) => (
            <Link key={b.name} href={b.href} className="flex flex-col gap-[12px] w-[206px] flex-shrink-0">
              <div className="relative aspect-square rounded-[2px] overflow-hidden bg-[#b7a78c]">
                {b.photo ? (
                  <StoredPhoto photo={b.photo} alt={b.name} sizes="206px" />
                ) : (
                  <ListingPhotoPlaceholder listing={{ has_photos_in_review: b.photosInReview }} />
                )}
              </div>
              <div className="flex flex-col gap-[6px]">
                <p className="font-display font-bold text-[8px] text-[#b7a78c] tracking-[1.8px] uppercase">
                  {b.category}
                </p>
                <p className="font-display font-bold text-[13px] text-[#253022] leading-[19px]">{b.name}</p>
                {b.addressLabel && (
                  <p className="font-body font-semibold text-[10px] text-[#423926]">{b.addressLabel}</p>
                )}
                {b.neighborhood && <p className="font-body text-[10px] text-[#596155]">{b.neighborhood}</p>}
              </div>
              <div className="border border-[#253022] flex items-center justify-center py-[11px] rounded-[2px]">
                <span className="font-display font-bold text-[9px] text-[#253022] tracking-[1.6px] uppercase">
                  View shop
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Desktop ── */}
      <section className="hidden md:flex flex-col gap-12 bg-[#faf6e9] px-20 py-[100px]">
        <div className="flex items-center justify-between w-full">
          <h2 className="font-display font-bold text-[64px] text-[#151814] uppercase">
            Meet Your Neighbors
          </h2>
          <div className="flex items-center gap-3">
            <RowArrows row={desktopRef} step={380} />
            <Link
              href="/search"
              className="ml-2 font-display font-bold text-[20px] text-[#253022] uppercase flex items-center gap-2 hover:opacity-70 transition-opacity"
            >
              View all businesses
            </Link>
          </div>
        </div>
        <div
          ref={desktopRef}
          // Centred when every card fits; "safe" keeps a row that overflows starting at the left.
          className="flex justify-center-safe gap-8 items-stretch overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {businesses.map((b) => (
            <Link
              key={b.name}
              href={b.href}
              className="bg-white border border-[#dbe0d9] rounded-[16px] shadow-[0px_8px_24px_0px_rgba(37,48,34,0.04)] flex flex-col gap-3 p-6 w-[360px] flex-shrink-0 hover:shadow-[0px_12px_32px_0px_rgba(37,48,34,0.10)] transition-shadow"
            >
              <p className="font-display font-bold text-[20px] text-[#6b7d67] uppercase">{b.category}</p>
              <p className="font-display font-bold text-[20px] text-[#151814] uppercase">{b.name}</p>
              <div className="relative aspect-square rounded-[8px] overflow-hidden bg-[#b7a78c] flex-shrink-0">
                {b.photo ? (
                  <StoredPhoto photo={b.photo} alt={b.name} sizes="360px" />
                ) : (
                  <ListingPhotoPlaceholder listing={{ has_photos_in_review: b.photosInReview }} />
                )}
              </div>
              {b.addressLabel && (
                <p className="font-body font-semibold text-[16px] text-[#423926] line-clamp-1">{b.addressLabel}</p>
              )}
              <p className="font-body text-[20px] text-[#596155] leading-[1.5] line-clamp-2">
                {b.description ?? b.neighborhood}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
