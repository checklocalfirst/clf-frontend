"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { HERO_FRAME, heroShape } from "@/lib/listing/hero";
import { CENTER, dragFocalPoint, focalPointOf, panRange, pointStyle, MAX_ZOOM, type FocalColumns, type FocalPoint } from "@/lib/photos/focus";

/** The frames a photo can be shown in on the listing, as width / height. */
export const FRAME_SHAPES = {
  /** Gallery tiles, the owner portrait and timeline photos. */
  square: { ratio: 1, label: "Square, as in the gallery" },
  /** A wide main photo, across the top of the listing on a computer. */
  wide: { ratio: HERO_FRAME.wide.desktop, label: "Across the top, on a computer" },
  /** A wide main photo on a phone. */
  phone: { ratio: HERO_FRAME.wide.phone, label: "At the top, on a phone" },
  /** A tall main photo on a computer, beside the contact buttons. */
  tallDesktop: { ratio: HERO_FRAME.tall.desktop, label: "Beside the buttons, on a computer" },
  /** A tall main photo on a phone. */
  tallPhone: { ratio: HERO_FRAME.tall.phone, label: "At the top, on a phone" },
} as const;
export type FrameShape = keyof typeof FRAME_SHAPES;

/** Arrow keys move the photo this many percent; with Shift, more. */
const KEY_STEP = 2;
const KEY_STEP_LARGE = 10;

/**
 * The photo in a frame of `shape`, cropped like the listing crops it, with the focal point
 * at `point`. Shared by the draggable frame and the small previews beside it.
 */
function FramedImage({
  src,
  alt,
  point,
  shape,
  className = "",
  onMeasured,
}: {
  src: string;
  alt: string;
  point: FocalPoint;
  shape: FrameShape;
  className?: string;
  /** Told the photo's size in pixels once it has loaded. */
  onMeasured?: (size: { width: number; height: number }) => void;
}) {
  const measure = (img: HTMLImageElement | null) => {
    if (img && onMeasured && img.complete && img.naturalWidth > 0) onMeasured({ width: img.naturalWidth, height: img.naturalHeight });
  };
  return (
    <div className={`relative overflow-hidden bg-[#efe9dc] ${className}`} style={{ aspectRatio: String(FRAME_SHAPES[shape].ratio) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a signed or thumbnail URL, shown as it is (see PhotoThumb) */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        // A cached photo may have loaded before this rendered: the ref catches that case.
        ref={measure}
        onLoad={(e) => measure(e.currentTarget)}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
        style={pointStyle(point) ?? { objectPosition: "50% 50%" }}
      />
    </div>
  );
}

export interface PhotoFramerProps {
  /** The photo to frame: the largest version there is, so the preview is sharp. */
  src: string;
  /** Its name, for the frame's label ("Main photo", "Gallery photo 2"). */
  name: string;
  /** What it's saved with now (focal_x/focal_y). */
  photo: FocalColumns & { width?: number | null; height?: number | null };
  /** The shapes it's shown in on the listing; the first is the one to drag in. */
  shapes: readonly FrameShape[];
  /** Saves the point (null = the middle). Throwing keeps the dialog open; the caller says why. */
  onSave: (point: FocalPoint | null) => Promise<void>;
  onClose: () => void;
}

/**
 * "Adjust": shows a photo in the same frame the listing uses, and lets the person zoom in
 * and slide it until the part they want is in view (API 056/057). Drag with a mouse or
 * finger, or focus the frame and use the arrow keys. Other frames the photo appears in are
 * previewed beside it.
 *
 * A native <dialog> opened with showModal(), so the page behind is inert, Tab stays inside
 * and Escape closes it.
 */
export default function PhotoFramer({ src, name, photo, shapes, onSave, onClose }: PhotoFramerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const helpId = useId();
  const [point, setPoint] = useState<FocalPoint>(() => focalPointOf(photo) ?? CENTER);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ pointerId: number; startX: number; startY: number; start: FocalPoint } | null>(null);
  const [main, ...previews] = forPhotoShape(shapes.length > 0 ? shapes : ["square"], natural ?? photo);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // jsdom (tests) has no showModal; an open attribute shows it the same way there.
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    frameRef.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const zoom = point.zoom ?? 1;

  // How far the photo can move in the frame right now; nothing until it has loaded.
  function range() {
    const frame = frameRef.current?.getBoundingClientRect();
    if (!frame || !natural) return { x: 0, y: 0 };
    return panRange(natural, { width: frame.width, height: frame.height }, zoom);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (saving) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, start: point };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    setPoint(dragFocalPoint(current.start, { dx: e.clientX - current.startX, dy: e.clientY - current.startY }, range()));
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  // Arrow keys move the photo the way an arrow points, like dragging it.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    const clamp = (value: number) => Math.min(100, Math.max(0, value));
    setPoint((prev) => ({ ...prev, x: clamp(prev.x + move[0]), y: clamp(prev.y + move[1]) }));
  }

  async function save() {
    setSaving(true);
    try {
      const centered = Math.round(point.x) === 50 && Math.round(point.y) === 50 && zoom <= 1.005;
      await onSave(centered ? null : point);
      onClose();
    } catch {
      // The caller has said what went wrong; keep the dialog so nothing is lost.
    } finally {
      setSaving(false);
    }
  }

  // Already the frame's shape and not zoomed: nothing to slide until it's zoomed in.
  const fits = natural !== null && natural.height > 0 && zoom <= 1.005 && Math.abs(natural.width / natural.height / FRAME_SHAPES[main].ratio - 1) < 0.02;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={helpId}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      className="m-auto w-[min(640px,calc(100vw-32px))] rounded-[16px] border border-[#dbe0d9] bg-white p-0 backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-5 md:p-6">
        <div>
          <h2 id={titleId} className="font-display text-[18px] font-bold text-[#423926]">
            Adjust {name}
          </h2>
          <p id={helpId} className="mt-1 font-body text-[13px] text-[#596155]">
            Zoom in with the slider, then drag the photo until the part you want is in the frame. This is how the listing will show it. You can also use the arrow keys.
          </p>
        </div>

        <div
          ref={frameRef}
          role="img"
          tabIndex={0}
          aria-label={`${name}, shown ${FRAME_SHAPES[main].label.toLowerCase()}. ${Math.round(point.x)}% across, ${Math.round(point.y)}% down.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
          className="relative cursor-grab touch-none rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] focus-visible:ring-offset-2 active:cursor-grabbing"
        >
          <FramedImage
            src={src}
            alt=""
            point={point}
            shape={main}
            onMeasured={(size) => setNatural((prev) => (prev?.width === size.width && prev.height === size.height ? prev : size))}
            className={`rounded-[12px] ${main === "square" ? "mx-auto max-w-[360px]" : ""}`}
          />
        </div>

        <label className="flex items-center gap-3 font-body text-[13px] text-[#423926]">
          <span className="font-semibold">Zoom</span>
          <input
            type="range"
            min={100}
            max={MAX_ZOOM * 100}
            step={5}
            value={Math.round(zoom * 100)}
            disabled={saving}
            onChange={(e) => setPoint((prev) => ({ ...prev, zoom: Number(e.target.value) / 100 }))}
            aria-valuetext={zoom <= 1.005 ? "Not zoomed" : `${zoom.toFixed(1)} times`}
            className="flex-1 accent-[#2c4a34]"
          />
          <span className="w-[44px] text-right text-[12px] text-[#596155]">{zoom <= 1.005 ? "None" : `${zoom.toFixed(1)}×`}</span>
        </label>
        {fits && (
          <p className="font-body text-[12px] text-[#596155]">This photo is already the shape of the frame, so all of it shows. Zoom in to move it around.</p>
        )}

        {previews.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="font-body text-[12px] font-semibold text-[#423926]">Also shown:</p>
            <div className="flex flex-wrap items-start gap-3">
              {previews.map((shape) => (
                <figure key={shape} className="flex w-[160px] flex-col gap-1">
                  <FramedImage src={src} alt="" point={point} shape={shape} className="rounded-[8px]" />
                  <figcaption className="font-body text-[11px] text-[#596155]">{FRAME_SHAPES[shape].label}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-[8px] bg-[#2c4a34] px-5 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setPoint(CENTER)}
            disabled={saving}
            className="rounded-[8px] border border-[#dbe0d9] px-4 py-[9px] font-display text-[12px] font-bold uppercase text-[#423926] transition-colors hover:border-[#b7a78c] disabled:opacity-60"
          >
            Back to the middle
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="ml-auto px-2 py-[9px] font-display text-[12px] font-bold uppercase text-[#596155] transition-colors hover:text-[#423926] disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * A main photo's frames depend on its shape (heroShape): the wide ones for a wide photo,
 * the tall ones otherwise. `size` is the loaded image's, or else the stored one.
 */
function forPhotoShape(shapes: readonly FrameShape[], size: { width?: number | null; height?: number | null }): readonly FrameShape[] {
  if (heroShape(size) === "wide") return shapes;
  return shapes.map((s) => (s === "wide" ? "tallDesktop" : s === "phone" ? "tallPhone" : s));
}

/** The frames a photo in this spot is shown in on the listing (a main photo's, if wide). */
export function shapesForPlacement(placement: string | null | undefined): FrameShape[] {
  return placement === "main" || placement === "listing" ? ["wide", "phone", "square"] : ["square"];
}
