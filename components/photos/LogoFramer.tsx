"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CENTER, focalPointOf, MAX_ZOOM, type FocalColumns, type FocalPoint } from "@/lib/photos/focus";
import { LOGO_BOX, logoStyle, lookAtLogo } from "@/lib/photos/logoShape";
import AdjustDialog from "./AdjustDialog";

const KEY_STEP = 1;
const KEY_STEP_LARGE = 5;
const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

/**
 * "Adjust" for a logo: the round frame the listing uses, larger, where the logo can be dragged
 * any way and zoomed. Unlike a photo, a logo doesn't have to fill its frame, so it moves even
 * when it isn't zoomed. It opens with the logo where the listing has it now, which is centered
 * by itself until someone moves it (centerOfLogo).
 */
export default function LogoFramer({
  src,
  photo,
  onSave,
  onClose,
}: {
  src: string;
  photo: FocalColumns;
  /** Saves the point (null = centered by itself). Throwing keeps the window open. */
  onSave: (point: FocalPoint | null) => Promise<void>;
  onClose: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<FocalPoint | null>(() => focalPointOf(photo));
  const [auto, setAuto] = useState<FocalPoint | null>(null);
  // Asked for in a way that lets us read its pixels; if that's refused, it's still shown.
  const [readable, setReadable] = useState(true);
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ pointerId: number; startX: number; startY: number; start: FocalPoint } | null>(null);
  const point = chosen ?? auto ?? CENTER;
  const zoom = point.zoom ?? 1;

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (saving) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, start: point };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    // The logo follows the pointer: this many pixels are 1% of it, at this size.
    const percent = (e.currentTarget.getBoundingClientRect().width * LOGO_BOX * (current.start.zoom ?? 1)) / 100;
    if (percent <= 0) return;
    const { start } = current;
    setChosen({ ...start, x: clamp(start.x - (e.clientX - current.startX) / percent), y: clamp(start.y - (e.clientY - current.startY) / percent) });
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    setChosen({ ...point, x: clamp(point.x + move[0]), y: clamp(point.y + move[1]) });
  }

  async function save() {
    setSaving(true);
    try {
      await onSave(chosen);
      onClose();
    } catch {
      // The caller has said what went wrong; keep the window so nothing is lost.
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdjustDialog
      title="Adjust logo"
      help="Drag the logo to move it, and use the slider to make it bigger. This is how your listing will show it."
      resetLabel="Center it for me"
      saving={saving}
      focusRef={frameRef}
      onSave={save}
      onReset={() => setChosen(null)}
      onClose={onClose}
    >
      <div
        ref={frameRef}
        role="img"
        tabIndex={0}
        aria-label={`Logo in its circle. ${Math.round(point.x)}% across, ${Math.round(point.y)}% down. Use the arrow keys to move it.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        className="mx-auto flex aspect-square w-full max-w-[300px] cursor-grab touch-none items-center justify-center overflow-hidden rounded-full border border-[#423926]/30 bg-white outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] focus-visible:ring-offset-2 active:cursor-grabbing"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed or thumbnail URL, shown as it is (see PhotoThumb) */}
        <img
          src={src}
          alt=""
          draggable={false}
          key={String(readable)}
          crossOrigin={readable ? "anonymous" : undefined}
          onError={() => setReadable(false)}
          onLoad={(e) => setAuto(lookAtLogo(e.currentTarget).auto)}
          className="pointer-events-none h-[82%] w-[82%] select-none object-contain"
          style={logoStyle(point)}
        />
      </div>

      <label className="flex items-center gap-3 font-body text-[13px] text-[#423926]">
        <span className="font-semibold">Size</span>
        <input
          type="range"
          min={100}
          max={MAX_ZOOM * 100}
          step={5}
          value={Math.round(zoom * 100)}
          disabled={saving}
          onChange={(e) => setChosen({ ...point, zoom: Number(e.target.value) / 100 })}
          aria-valuetext={`${zoom.toFixed(1)} times`}
          className="flex-1 accent-[#2c4a34]"
        />
      </label>
    </AdjustDialog>
  );
}
