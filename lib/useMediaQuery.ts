"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether a CSS media query matches, kept up to date (e.g. "(min-width: 768px)" or
 * "(prefers-reduced-motion: reduce)"). The server can't know, so server rendering and the
 * first client render use `serverValue`; React then switches to the real answer without a
 * hydration warning. Pick the `serverValue` that is right for most visitors.
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== "function") return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window.matchMedia === "function" ? window.matchMedia(query).matches : serverValue),
    () => serverValue
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** The visitor asked their device for less motion: skip autoscroll and marquees. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION);
}

/** The same question outside rendering (in an event handler or effect). True when it can't be asked. */
export function prefersReducedMotion(): boolean {
  return typeof window === "undefined" || typeof window.matchMedia !== "function" || window.matchMedia(REDUCED_MOTION).matches;
}
