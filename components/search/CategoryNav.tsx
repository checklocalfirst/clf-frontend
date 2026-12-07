"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { useScrollOverflow } from "@/lib/useScrollOverflow";
import { CategoryIcon } from "@/lib/search/categoryIcons";
import ScrollArrow from "@/components/ScrollArrow";

export interface CategoryTile {
  label: string;
  /** The category's slug; null for the "All businesses" tile. */
  slug: string | null;
  href: string;
  /** This tile is the page being shown. */
  current: boolean;
}

const HEADING = "Browse by category";
const NO_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Scrolls the current tile into the middle of its row (not the page), so it's in view on load. */
function useCurrentTileInView(row: React.RefObject<HTMLUListElement | null>) {
  useEffect(() => {
    const el = row.current;
    const current = el?.querySelector<HTMLElement>("[aria-current='page']");
    if (!el || !current || el.clientWidth === 0) return;
    el.scrollTo({ left: current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2, behavior: "instant" });
  }, [row]);
}

/**
 * The category tiles above the search results: one row that scrolls sideways. The tile for
 * the page being shown is marked (aria-current and a highlight). On desktops, arrows next
 * to the heading scroll the row when some tiles are out of view, and a fade marks the
 * hidden edge; phones swipe. A navigation landmark named by its visible title, which is
 * not a heading, so the page's h1 (the results heading) is its first heading.
 */
export default function CategoryNav({ tiles }: { tiles: CategoryTile[] }) {
  const headingId = useId();
  const mobileHeadingId = useId();
  const desktopRow = useRef<HTMLUListElement>(null);
  const mobileRow = useRef<HTMLUListElement>(null);
  // Twenty categories don't fit in 1200px, so assume the row overflows until measured.
  const { canScrollLeft, canScrollRight } = useScrollOverflow(desktopRow, { canScrollLeft: false, canScrollRight: true });
  const reducedMotion = usePrefersReducedMotion();
  useCurrentTileInView(desktopRow);
  useCurrentTileInView(mobileRow);

  function scrollRow(direction: "left" | "right") {
    const el = desktopRow.current;
    if (!el) return;
    const distance = el.clientWidth * 0.8;
    el.scrollBy({ left: direction === "right" ? distance : -distance, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <>
      {/* Desktop */}
      <nav aria-labelledby={headingId} className="hidden md:flex flex-col pt-[56px] pb-[32px]">
        <div className="flex items-end justify-between gap-6 mb-3">
          <p id={headingId} className="font-display font-bold text-[56px] text-[#423926] leading-none uppercase">
            {HEADING}
          </p>
          {(canScrollLeft || canScrollRight) && (
            <div className="flex items-center gap-3 pb-1">
              <ScrollArrow direction="left" label="Scroll categories left" disabled={!canScrollLeft} onClick={() => scrollRow("left")} />
              <ScrollArrow direction="right" label="Scroll categories right" disabled={!canScrollRight} onClick={() => scrollRow("right")} />
            </div>
          )}
        </div>
        <div className="h-px bg-[#dbe0d9] w-full mb-3" />
        <div className="relative">
          <ul ref={desktopRow} className={`flex gap-4 overflow-x-auto py-2 ${NO_SCROLLBAR}`}>
            {tiles.map((tile) => (
              <li key={tile.href} className="flex-shrink-0">
                <CategoryLink tile={tile} size="desktop" />
              </li>
            ))}
          </ul>
          {/* Fades over the tiles cut off at either edge: there is more to see that way. */}
          {canScrollLeft && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#faf6e9] to-transparent" />
          )}
          {canScrollRight && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#faf6e9] to-transparent" />
          )}
        </div>
        <div className="h-px bg-[#dbe0d9] w-full mt-4" />
      </nav>

      {/* Mobile */}
      <nav aria-labelledby={mobileHeadingId} className="md:hidden flex flex-col pt-7 pb-4">
        <p id={mobileHeadingId} className="font-display font-bold text-[28px] text-[#423926] mb-3 leading-none uppercase">
          {HEADING}
        </p>
        <div className="h-px bg-[#dbe0d9] mb-4" />
        <ul ref={mobileRow} className={`flex gap-2 overflow-x-auto pb-2 ${NO_SCROLLBAR}`}>
          {tiles.map((tile) => (
            <li key={tile.href} className="flex-shrink-0">
              <CategoryLink tile={tile} size="mobile" />
            </li>
          ))}
        </ul>
        <div className="h-px bg-[#dbe0d9] mt-4" />
      </nav>
    </>
  );
}

const SIZES = {
  desktop: { link: "w-[150px] gap-[10px] px-2 py-3", icon: "w-[60px] h-[60px]", label: "text-[15px]" },
  mobile: { link: "w-[88px] gap-2 px-1 py-2", icon: "w-9 h-9", label: "text-[11px]" },
} as const;

function CategoryLink({ tile, size }: { tile: CategoryTile; size: keyof typeof SIZES }) {
  const s = SIZES[size];
  return (
    <Link
      href={tile.href}
      aria-current={tile.current ? "page" : undefined}
      className={`group flex flex-col items-center rounded-[12px] ${s.link} ${
        tile.current ? "bg-[#e8ebe6] text-[#2c4a34]" : "text-[#423926]"
      }`}
    >
      <CategoryIcon slug={tile.slug} className={s.icon} strokeWidth={tile.current ? 1.75 : 1.5} />
      <span
        className={`font-mono ${s.label} text-center leading-tight ${
          tile.current ? "font-bold underline underline-offset-4" : "group-hover:underline"
        }`}
      >
        {tile.label}
      </span>
    </Link>
  );
}
