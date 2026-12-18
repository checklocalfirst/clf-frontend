"use client";

import { useEffect, useRef, useState } from "react";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { squareCoverSizes } from "@/lib/photos/coverSizes";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";

interface GalleryPhoto extends CardPhoto {
  id: number;
}

function ArrowButton({ direction, onClick }: { direction: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction === "left" ? "Previous" : "Next"}
      className="w-8 h-8 md:w-11 md:h-11 flex-shrink-0 flex items-center justify-center rounded-full border border-[#dbe0d9] bg-white hover:bg-[#f4f3ee] transition-colors cursor-pointer"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        {direction === "left" ? (
          <path d="M10 4L4 8l6 4" stroke="#253022" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M6 4l6 4-6 4" stroke="#253022" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}

// 1-2 photos lay out full-size side by side (no point scrolling what already fits);
// 3+ switches to a fixed-tile horizontal scroller with arrow controls and autoscroll.
const SCROLL_THRESHOLD = 3;

const AUTOSCROLL_PX_PER_TICK = 1;
const AUTOSCROLL_INTERVAL_MS = 30;
const AUTOSCROLL_RESUME_DELAY_MS = 2500;

// One layout for every screen size (md: is the desktop breakpoint), so each photo is in
// the page once. `width` must match the tile widths, or phones download desktop files;
// squareCoverSizes widens it for landscape photos, which the tiles crop.
// On a computer the photos always span the page's full width (inside its 64px margins),
// so there is no empty space beside them (Tessa, Dec 2026): three tiles across, two at
// 4:3, or one wide 2:1 banner.
const TILE = {
  scroller: {
    className: "w-[220px] md:w-[calc((100vw-176px)/3)] flex-shrink-0",
    width: { desktop: "calc((100vw - 176px) / 3)", mobile: "220px" },
  },
  single: {
    className: "w-full md:aspect-[2/1]",
    width: { desktop: "calc(100vw - 128px)", mobile: "calc(100vw - 32px)" },
  },
  pair: {
    className: "flex-1 md:aspect-[4/3]",
    width: { desktop: "calc(50vw - 76px)", mobile: "calc(50vw - 22px)" },
  },
} as const;

/**
 * The row of photos under About. `phoneLead` (the feature photo, API 060) goes first on
 * phones only: on a computer it sits beside About instead (AboutSection). The layout
 * (scroller, pair or single) follows the computer's count.
 */
export default function BusinessGallery({
  photos,
  businessName,
  phoneLead = null,
}: {
  photos: GalleryPhoto[];
  businessName: string;
  phoneLead?: GalleryPhoto | null;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  // Autoscroll stops while the pointer is over the photos, while keyboard focus is on the
  // gallery's controls, for a moment after a tap or arrow click, and always for visitors
  // whose device asks for less motion.
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const paused = hovering || focused || interacting || reducedMotion;
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollable = photos.length >= SCROLL_THRESHOLD;
  // With only the phone lead photo (no gallery), phones show it alone.
  const tile = scrollable ? TILE.scroller : photos.length <= 1 ? TILE.single : TILE.pair;

  // Creeps the scroller rightward and loops back to the start — only kicks in once there
  // are enough photos that scrolling is actually possible.
  useEffect(() => {
    if (!scrollable || paused) return;
    const interval = setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;
      el.scrollLeft = el.scrollLeft >= maxScroll - 1 ? 0 : el.scrollLeft + AUTOSCROLL_PX_PER_TICK;
    }, AUTOSCROLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [scrollable, paused]);

  useEffect(() => {
    return () => {
      if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    };
  }, []);

  // Manual interaction (arrow click, touch drag) pauses autoscroll briefly
  // instead of fighting the user's own scroll.
  function pauseThenResume() {
    setInteracting(true);
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    resumeTimeoutRef.current = setTimeout(() => setInteracting(false), AUTOSCROLL_RESUME_DELAY_MS);
  }

  if (photos.length === 0 && !phoneLead) return null;
  const tiles = phoneLead ? [{ photo: phoneLead, phoneOnly: true }, ...photos.map((photo) => ({ photo, phoneOnly: false }))] : photos.map((photo) => ({ photo, phoneOnly: false }));

  // One tile (plus the gap) per click, whatever the screen size.
  function scrollOneTile(dir: "left" | "right") {
    pauseThenResume();
    const el = scrollerRef.current;
    // The first tile that is showing: the phone-only lead photo is hidden on a computer.
    const first = el ? ([...el.children] as HTMLElement[]).find((child) => child.offsetWidth > 0) ?? null : null;
    if (!el || !first) return;
    const amount = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    el.scrollBy({ left: dir === "right" ? amount : -amount, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <div
      className={`bg-[#faf6e9] px-[16px] md:px-[64px] pt-[8px] md:pt-[16px] pb-[32px] md:pb-[48px] ${photos.length === 0 ? "md:hidden" : ""}`}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setFocused(false);
      }}
    >
      {scrollable && (
        <div
          className={`flex items-center justify-end gap-2 md:gap-3 mb-[16px] md:mb-[24px] ${photos.length === SCROLL_THRESHOLD ? "md:hidden" : ""}`}
        >
          <ArrowButton direction="left" onClick={() => scrollOneTile("left")} />
          <ArrowButton direction="right" onClick={() => scrollOneTile("right")} />
        </div>
      )}
      <div
        ref={scrollerRef}
        onMouseEnter={() => scrollable && setHovering(true)}
        onMouseLeave={() => scrollable && setHovering(false)}
        onTouchStart={() => scrollable && pauseThenResume()}
        className={
          scrollable
            ? "flex gap-3 md:gap-6 overflow-x-auto pb-1 md:pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "flex gap-3 md:gap-6"
        }
      >
        {tiles.map(({ photo, phoneOnly }, i) => (
          <div
            key={photo.id}
            className={`relative aspect-square rounded-[10px] md:rounded-[12px] overflow-hidden bg-[#c9d2cf] ${tile.className} ${phoneOnly ? "md:hidden" : ""}`}
          >
            {/* Lazy: the hero above is the page's main image (HeroPhoto). */}
            <StoredPhoto photo={photo} alt={`${businessName} gallery photo ${i + 1}`} sizes={squareCoverSizes(tile.width, photo)} />
          </div>
        ))}
      </div>
    </div>
  );
}
