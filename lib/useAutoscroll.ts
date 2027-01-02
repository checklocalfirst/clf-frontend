"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";

const PX_PER_TICK = 1;
const INTERVAL_MS = 30;
const RESUME_DELAY_MS = 2500;

/**
 * Creeps a horizontal scroller along by itself, going back to the start at the end (listing
 * galleries, Meet Your Neighbors). It stops while the pointer is over the row, while
 * keyboard focus is on it or its controls, for a moment after a touch or arrow click, and
 * always for visitors whose device asks for less motion.
 *
 * Spread `rowProps` on the scroller and `areaProps` on the element holding the scroller and
 * its arrows. Call `pauseThenResume` when an arrow scrolls the row. `intervalMs` is the time
 * between one-pixel steps: higher is slower.
 */
export function useAutoscroll(row: RefObject<HTMLElement | null>, enabled = true, intervalMs = INTERVAL_MS) {
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const resumeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = enabled && !hovering && !focused && !interacting && !reducedMotion;

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const el = row.current;
      if (!el) return;
      // 0 when everything fits, or when the row is hidden at this screen size.
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;
      el.scrollLeft = el.scrollLeft >= maxScroll - 1 ? 0 : el.scrollLeft + PX_PER_TICK;
    }, intervalMs);
    return () => clearInterval(interval);
  }, [row, running, intervalMs]);

  useEffect(
    () => () => {
      if (resumeTimeout.current) clearTimeout(resumeTimeout.current);
    },
    []
  );

  // Steps aside for the visitor's own scrolling instead of fighting it.
  const pauseThenResume = useCallback(() => {
    setInteracting(true);
    if (resumeTimeout.current) clearTimeout(resumeTimeout.current);
    resumeTimeout.current = setTimeout(() => setInteracting(false), RESUME_DELAY_MS);
  }, []);

  return {
    pauseThenResume,
    rowProps: {
      onMouseEnter: () => setHovering(true),
      onMouseLeave: () => setHovering(false),
      onTouchStart: pauseThenResume,
      onTouchEnd: pauseThenResume,
    },
    areaProps: {
      // Keyboard focus only: a clicked arrow keeps focus, and shouldn't stop the row for good.
      onFocus: (e: FocusEvent) => setFocused(e.target.matches(":focus-visible")),
      onBlur: (e: FocusEvent) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setFocused(false);
      },
    },
  };
}
