"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ListingPreviewProvider } from "./ListingPreview";

/** The screens the frame can stand in for, in CSS pixels. */
export const FRAME_SCREENS = {
  computer: { width: 1280, height: 800 },
  phone: { width: 390, height: 720 },
} as const;
export type FrameScreen = keyof typeof FRAME_SCREENS;

// A doctype, or the browser lays the page out by old rules.
const BLANK_PAGE = "<!DOCTYPE html><html><head></head><body></body></html>";

/** Gives the frame's blank page this page's styles and fonts, and returns where to draw. */
function dressUp(doc: Document): HTMLElement {
  doc.documentElement.lang = "en";
  doc.documentElement.className = document.documentElement.className;
  document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => doc.head.appendChild(doc.importNode(node, true)));
  doc.body.style.background = "#faf6e9";
  // A photo file dropped beside its place would open in the frame instead of the listing.
  for (const type of ["dragover", "drop"] as const) doc.addEventListener(type, (e) => e.preventDefault());
  return doc.body;
}

/** The first visible picture showing `url`, whether as it is or through the image optimiser. */
export function findPicture(root: ParentNode, url: string): HTMLImageElement | null {
  const encoded = encodeURIComponent(url);
  const shows = (img: HTMLImageElement) => [img.getAttribute("src"), img.getAttribute("srcset")].some((value) => value?.includes(url) || value?.includes(encoded));
  return [...root.querySelectorAll("img")].find((img) => shows(img) && img.getClientRects().length > 0) ?? null;
}

/** Scrolls the frame (never the page around it) so the picture is in the middle. */
function showPicture(win: Window, url: string) {
  const picture = findPicture(win.document, url);
  if (!picture) return;
  // Sideways first: a gallery photo may be past the edge of its row.
  for (let el = picture.parentElement; el; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth && win.getComputedStyle(el).overflowX === "auto") {
      const row = el.getBoundingClientRect();
      const box = picture.getBoundingClientRect();
      el.scrollLeft += box.left - row.left - (row.width - box.width) / 2;
      break;
    }
  }
  const box = picture.getBoundingClientRect();
  win.scrollTo({ top: win.scrollY + box.top - Math.max(24, (win.innerHeight - box.height) / 2) });
}

/**
 * A small window onto a listing, laid out as a computer or a phone shows it whatever this
 * window's own size: the page's styles depend on the width of the window they're in, so the
 * listing is drawn inside an <iframe> of the right width and scaled down to fit. The frame
 * holds a blank page of our own (no address is loaded, which X-Frame-Options would refuse).
 *
 * Links and buttons inside don't go anywhere, except those for adding photos (inside a
 * `data-photo-slot`). `showing` scrolls to the photo with that URL. `fit="page"` shows the
 * whole page at once instead of a window to scroll in, and `jumpTo` (a selector) scrolls
 * this page to a part of it. Inside, `--ui` is what to multiply a size by to undo the scale.
 */
export default function ListingFrame({
  screen,
  showing = null,
  fit = "window",
  jumpTo = null,
  title,
  children,
}: {
  screen: FrameScreen;
  showing?: string | null;
  fit?: "window" | "page";
  jumpTo?: string | null;
  title: string;
  children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [pageHeight, setPageHeight] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [room, setRoom] = useState(0);
  const { width } = FRAME_SCREENS[screen];
  const height = fit === "page" && pageHeight > 0 ? pageHeight : FRAME_SCREENS[screen].height;
  const scale = room > 0 ? Math.min(1, room / width) : 0;

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setRoom(el.getBoundingClientRect().width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!body || !win || !showing || scale === 0) return;
    // Once when it's drawn, and once more when the fonts and styles have settled.
    const timers = [100, 700].map((delay) => setTimeout(() => showPicture(win, showing), delay));
    return () => timers.forEach(clearTimeout);
  }, [body, showing, screen, scale]);

  useEffect(() => {
    const el = content.current;
    if (!body || !el || fit !== "page" || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setPageHeight(Math.ceil(el.getBoundingClientRect().height)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [body, fit]);

  useEffect(() => {
    if (scale > 0) body?.ownerDocument.documentElement.style.setProperty("--ui", String(1 / scale));
  }, [body, scale]);

  const settled = scale > 0 && pageHeight > 0;
  useEffect(() => {
    if (!jumpTo || !settled) return;
    const timer = setTimeout(() => {
      const el = frame.current;
      const target = el?.contentDocument?.querySelector<HTMLElement>(jumpTo);
      if (!el || !target) return;
      const shrunk = el.getBoundingClientRect().width / el.offsetWidth;
      // 112 px clears the sticky site header.
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + target.getBoundingClientRect().top * shrunk - 112 });
      target.focus({ preventScroll: true });
    }, 500);
    return () => clearTimeout(timer);
  }, [jumpTo, settled]);

  return (
    <div ref={box} className="flex justify-center overflow-hidden bg-[#efe9dc]" style={{ height: height * scale || undefined }}>
      <div style={{ width: width * scale, height: height * scale }}>
        <iframe
          ref={frame}
          title={title}
          srcDoc={BLANK_PAGE}
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument;
            if (doc) setBody(dressUp(doc));
          }}
          className="block border-0"
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left" }}
        />
      </div>
      {body &&
        createPortal(
          <ListingPreviewProvider>
            <div
              ref={content}
              className="flow-root"
              onClickCapture={(e) => {
                const el = e.target as Element;
                if (el.closest?.("a")) e.preventDefault();
                // The listing's own buttons (hours, save) open things meant for shoppers.
                if (fit === "page" && !el.closest?.("[data-photo-slot]")) e.stopPropagation();
              }}
            >
              {children}
            </div>
          </ListingPreviewProvider>,
          body
        )}
    </div>
  );
}
