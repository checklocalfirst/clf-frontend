"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useAutoscroll } from "@/lib/useAutoscroll";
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

const HEADING = "Browse by Category";
/** About 16px a second, half the speed of Meet Your Neighbors: these are small and get clicked. */
const DRIFT_INTERVAL_MS = 60;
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
 * The category tiles in a green band across the page: one row that scrolls sideways. The tile for
 * the page being shown is marked (aria-current and a highlight). On desktops, arrows either
 * side scroll the row when some tiles are out of view, and a fade marks the
 * hidden edge; phones swipe. The row drifts along slowly by itself (Tessa, Dec 2026), except
 * on a category's own page, where its tile stays in view. A navigation landmark named by its visible title, which is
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
  const drifts = !tiles.some((tile) => tile.current && tile.slug !== null);
  // Only the row showing at this screen size moves: the other has no width.
  const desktop = useAutoscroll(desktopRow, drifts, DRIFT_INTERVAL_MS);
  const mobile = useAutoscroll(mobileRow, drifts, DRIFT_INTERVAL_MS);

  function scrollRow(direction: "left" | "right") {
    const el = desktopRow.current;
    if (!el) return;
    desktop.pauseThenResume();
    const distance = el.clientWidth * 0.8;
    el.scrollBy({ left: direction === "right" ? distance : -distance, behavior: reducedMotion ? "auto" : "smooth" });
  }

  const overflows = canScrollLeft || canScrollRight;

  return (
    <div className="bg-forest px-5 md:px-10">
      {/* Desktop */}
      <nav {...desktop.areaProps} aria-labelledby={headingId} className="hidden md:block mx-auto w-full max-w-[1240px] py-12">
        <p id={headingId} className="mb-8 text-center font-display font-bold text-[32px] leading-[1.15] tracking-[-0.5px] text-cream-warm">
          {HEADING}
        </p>
        <div className="flex items-center gap-4">
          {overflows && <ScrollArrow direction="left" label="Scroll categories left" disabled={!canScrollLeft} onClick={() => scrollRow("left")} />}
          <div className="relative min-w-0 flex-1">
            <ul ref={desktopRow} {...desktop.rowProps} className={`flex items-start gap-3 overflow-x-auto py-1 ${NO_SCROLLBAR}`}>
              {tiles.map((tile) => (
                // The auto margins center a row that fits, and give way when it doesn't.
                <li key={tile.href} className="flex flex-shrink-0 first:ml-auto last:mr-auto">
                  <CategoryLink tile={tile} size="desktop" />
                </li>
              ))}
            </ul>
            {/* Fades over the tiles cut off at either edge: there is more to see that way. */}
            {canScrollLeft && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-forest to-transparent" />
            )}
            {canScrollRight && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-forest to-transparent" />
            )}
          </div>
          {overflows && <ScrollArrow direction="right" label="Scroll categories right" disabled={!canScrollRight} onClick={() => scrollRow("right")} />}
        </div>
      </nav>

      {/* Mobile: the row runs to the screen's edges, so a cut-off tile shows there is more */}
      <nav {...mobile.areaProps} aria-labelledby={mobileHeadingId} className="md:hidden py-8">
        <p id={mobileHeadingId} className="mb-5 text-center font-display font-bold text-[24px] leading-[1.15] tracking-[-0.5px] text-cream-warm">
          {HEADING}
        </p>
        <ul ref={mobileRow} {...mobile.rowProps} className={`-mx-5 flex items-start gap-2 overflow-x-auto px-5 py-1 ${NO_SCROLLBAR}`}>
          {tiles.map((tile) => (
            <li key={tile.href} className="flex flex-shrink-0">
              <CategoryLink tile={tile} size="mobile" />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

const SIZES = {
  desktop: { link: "w-[148px] gap-3 px-2 py-4", icon: "w-[44px] h-[44px]", label: "text-[17px]" },
  mobile: { link: "w-[104px] gap-2 px-1 py-3", icon: "w-8 h-8", label: "text-[15px]" },
} as const;

function CategoryLink({ tile, size }: { tile: CategoryTile; size: keyof typeof SIZES }) {
  const s = SIZES[size];
  return (
    <Link
      href={tile.href}
      aria-current={tile.current ? "page" : undefined}
      className={`group flex flex-col items-center rounded-[12px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${s.link} ${
        tile.current ? "bg-cream-warm text-forest focus-visible:outline-forest" : "text-cream-warm hover:bg-white/10 focus-visible:outline-cream-warm"
      }`}
    >
      <CategoryIcon slug={tile.slug} className={s.icon} strokeWidth={1.5} />
      <span className={`font-body ${s.label} text-center leading-[1.3] ${tile.current ? "font-bold" : "group-hover:underline underline-offset-4"}`}>
        {tile.label}
      </span>
    </Link>
  );
}
