"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export interface NavLink {
  label: string;
  href: string;
  /** Optional count shown as a pill, e.g. items waiting. Hidden when 0 or missing. */
  badge?: number | null;
  /** Read after the count by screen readers, e.g. "waiting". Defaults to "to look at". */
  badgeLabel?: string;
  /** Shown before the label. */
  icon?: ReactNode;
  /** The heading this link sits under. A link in a new group starts a new heading (from md up). */
  group?: string;
}

const PLAIN = {
  link: "font-display font-bold text-[13px] uppercase px-4 py-3 rounded-[8px]",
  active: "bg-[#2c4a34] text-white",
  idle: "text-[#596155] hover:bg-[#f0f5ee] hover:text-[#253022]",
  badge: "ml-2 bg-[#2c4a34] text-white",
  activeBadge: "ml-2 bg-white text-[#2c4a34]",
};

/** The admin area's quieter links, with icons and group headings. */
const GROUPED = {
  link: "flex items-center gap-3 font-body font-medium text-[15px] px-3 py-[9px] rounded-[10px]",
  active: "bg-[#e4ebe1] text-[#253022]",
  idle: "text-[#41523d] hover:bg-[#f0f5ee] hover:text-[#253022]",
  badge: "md:ml-auto bg-[#a8552f] text-white",
  activeBadge: "md:ml-auto bg-[#a8552f] text-white",
};

/** Fades over the row's edges on a phone, in the dashboard background colour. */
const fadeCls = "pointer-events-none absolute inset-y-0 w-10 from-[#faf8f5] to-transparent md:hidden";

/**
 * Which ends of a horizontally scrolling element have more to scroll to. Kept up to date
 * on scroll and resize; call `measure` after changing the scroll position yourself.
 */
function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ before: false, after: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const before = el.scrollLeft > 1;
    const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((prev) => (prev.before === before && prev.after === after ? prev : { before, after }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  return { ref, edges, measure };
}

/**
 * The dashboard's section links: a column beside the page from md up, and one row that
 * scrolls sideways on a phone. There, a fade at the edge shows more links are hidden that
 * way, and the current page's link is scrolled into view (it can start off-screen).
 */
export default function SidebarNav({ links, look = "plain", activeHref }: {
  links: NavLink[];
  look?: "plain" | "grouped";
  /** The link to mark as current, when it isn't simply the one for this address. */
  activeHref?: string;
}) {
  const pathname = usePathname();
  const current = activeHref ?? pathname;
  const style = look === "grouped" ? GROUPED : PLAIN;
  const { ref: nav, edges, measure } = useScrollEdges<HTMLElement>();

  useEffect(() => {
    const el = nav.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && active && el.scrollWidth > el.clientWidth) {
      el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2 });
    }
    measure();
  }, [pathname, nav, measure]);

  return (
    <div className="relative">
      {/* relative: the badges' sr-only text is absolutely positioned, and must stay inside the
          scrolling row; otherwise it sits past the screen's edge and the page scrolls sideways. */}
      <nav ref={nav} onScroll={measure} className="relative flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
        {links.map(({ label, href, badge, badgeLabel = "to look at", icon, group }, index) => {
          const active = current === href;
          const heading = group && group !== links[index - 1]?.group ? group : null;
          return (
            <Fragment key={href}>
              {heading && <p className="hidden md:block font-body font-semibold text-[12px] text-[#7a6a4d] px-3 pt-4 pb-1">{heading}</p>}
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap transition-colors ${style.link} ${active ? style.active : style.idle}`}
              >
                {icon}
                {label}
                {badge ? (
                  <span
                    className={`inline-flex min-w-[20px] justify-center rounded-full px-[6px] py-[1px] text-[11px] tabular-nums ${active ? style.activeBadge : style.badge}`}
                  >
                    {badge}
                    <span className="sr-only"> {badgeLabel}</span>
                  </span>
                ) : null}
              </Link>
            </Fragment>
          );
        })}
      </nav>
      {edges.before && <div aria-hidden className={`${fadeCls} left-0 bg-gradient-to-r`} />}
      {edges.after && <div aria-hidden className={`${fadeCls} right-0 bg-gradient-to-l`} />}
    </div>
  );
}
