"use client";

import { useEffect, useState, type RefObject } from "react";

export interface ScrollOverflow {
  /** Content is hidden off the left edge: there is somewhere to scroll back to. */
  canScrollLeft: boolean;
  /** Content is hidden off the right edge. */
  canScrollRight: boolean;
}

/**
 * Whether a horizontal scroller has anything hidden to either side, kept up to date as it
 * scrolls and resizes. Use it to show scroll arrows only when they would do something.
 * `initial` is used until the first measurement (and in server rendering): pass what is
 * most likely, so the arrows don't flash in or out on load.
 */
export function useScrollOverflow(ref: RefObject<HTMLElement | null>, initial: ScrollOverflow): ScrollOverflow {
  const [state, setState] = useState(initial);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    function measure() {
      const node = el!;
      // 1px of slack: browsers report fractional scroll positions.
      const next = {
        canScrollLeft: node.scrollLeft > 1,
        canScrollRight: node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
      };
      setState((prev) =>
        prev.canScrollLeft === next.canScrollLeft && prev.canScrollRight === next.canScrollRight ? prev : next
      );
    }
    // A ResizeObserver reports once as soon as it starts observing, which is the first measurement.
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer?.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [ref]);

  return state;
}
