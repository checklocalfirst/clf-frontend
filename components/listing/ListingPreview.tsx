"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** Width the preview lays a listing out at from the md breakpoint up: a laptop's. */
export const PREVIEW_DESKTOP_WIDTH = 1280;
const DESKTOP_QUERY = "(min-width: 768px)";

const ListingPreviewContext = createContext(false);

/**
 * True inside the owner's private preview of their listing, which renders the public page's
 * own components. The buttons there look the same but do nothing that counts: no analytics
 * events, no favourite saved, no discount code revealed.
 */
export function useIsListingPreview(): boolean {
  return useContext(ListingPreviewContext);
}

/** Marks everything inside as a preview (useIsListingPreview). */
export function ListingPreviewProvider({ children }: { children: ReactNode }) {
  return <ListingPreviewContext.Provider value={true}>{children}</ListingPreviewContext.Provider>;
}

/**
 * The owner's preview of their listing (/dashboard/me): the public page's sections, marked
 * as a preview (useIsListingPreview). From the md breakpoint up the page is laid out as a
 * laptop shows it, PREVIEW_DESKTOP_WIDTH wide, and scaled to fit beside the dashboard menu,
 * so it looks like the real page rather than a squeezed one. Phones get it at their width.
 */
export default function ListingPreview({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = frame.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const measure = () =>
      setScale(desktop.matches ? Math.min(1, el.getBoundingClientRect().width / PREVIEW_DESKTOP_WIDTH) : null);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <ListingPreviewContext.Provider value={true}>
      <div ref={frame} className="overflow-hidden">
        {/* zoom (unlike transform) scales the layout too, so the frame is as tall as the page. */}
        <div style={scale === null ? undefined : { width: PREVIEW_DESKTOP_WIDTH, zoom: scale }}>{children}</div>
      </div>
    </ListingPreviewContext.Provider>
  );
}
