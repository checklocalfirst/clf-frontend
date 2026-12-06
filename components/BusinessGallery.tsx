"use client";

import { useEffect, useRef, useState } from "react";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";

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
// the page once. `sizes` must match the tile widths, or phones download desktop files.
const TILE = {
  scroller: {
    className: "w-[220px] md:w-[380px] flex-shrink-0",
    sizes: "(min-width: 768px) 380px, 220px",
  },
  single: {
    // Capped so a lone square photo doesn't grow to the full page width.
    className: "w-full md:w-[500px] md:max-w-full",
    sizes: "(min-width: 768px) 500px, calc(100vw - 32px)",
  },
  pair: {
    className: "flex-1 md:flex-initial md:w-[500px] md:max-w-full",
    sizes: "(min-width: 768px) 500px, calc(50vw - 22px)",
  },
} as const;

export default function BusinessGallery({ photos, businessName }: { photos: GalleryPhoto[]; businessName: string }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollable = photos.length >= SCROLL_THRESHOLD;
  const tile = scrollable ? TILE.scroller : photos.length === 1 ? TILE.single : TILE.pair;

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
    setPaused(true);
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    resumeTimeoutRef.current = setTimeout(() => setPaused(false), AUTOSCROLL_RESUME_DELAY_MS);
  }

  if (photos.length === 0) return null;

  // One tile (plus the gap) per click, whatever the screen size.
  function scrollOneTile(dir: "left" | "right") {
    pauseThenResume();
    const el = scrollerRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const amount = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    el.scrollBy({ left: dir === "right" ? amount : -amount, behavior: "smooth" });
  }

  return (
    <div className="bg-[#faf6e9] px-[16px] md:px-[64px] pt-[8px] md:pt-[16px] pb-[32px] md:pb-[48px]">
      {scrollable && (
        <div className="flex items-center justify-end gap-2 md:gap-3 mb-[16px] md:mb-[24px]">
          <ArrowButton direction="left" onClick={() => scrollOneTile("left")} />
          <ArrowButton direction="right" onClick={() => scrollOneTile("right")} />
        </div>
      )}
      <div
        ref={scrollerRef}
        onMouseEnter={() => scrollable && setPaused(true)}
        onMouseLeave={() => scrollable && setPaused(false)}
        onTouchStart={() => scrollable && pauseThenResume()}
        className={
          scrollable
            ? "flex gap-3 md:gap-6 overflow-x-auto pb-1 md:pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "flex gap-3 md:gap-6 md:justify-center"
        }
      >
        {photos.map((photo, i) => (
          <div
            key={photo.id}
            className={`relative aspect-square rounded-[10px] md:rounded-[12px] overflow-hidden bg-[#c9d2cf] ${tile.className}`}
          >
            <StoredPhoto
              photo={photo}
              alt={`${businessName} gallery photo ${i + 1}`}
              sizes={tile.sizes}
              // The first photo is usually the largest thing on screen when the page opens.
              important={i === 0}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
