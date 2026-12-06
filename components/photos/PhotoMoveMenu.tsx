"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { moveLabel, spotKey, type OwnerPhoto, type PhotoSpot } from "@/lib/photos/model";
import { moveTargets } from "@/lib/photos/spots";
import { usePhotoSpots } from "./PhotoSpotsProvider";

/** Small text buttons on a photo. min-h keeps each a 24 px tap target on a phone (WCAG 2.5.8). */
export const photoActionCls =
  "inline-flex min-h-6 items-center font-display text-[11px] font-bold uppercase text-[#596155] transition-colors hover:text-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

/**
 * "Move" for an approved photo: a button that shows the spots it can go to (PLAN §13). This
 * is the keyboard and phone way to do what dragging does; a plain disclosure (a button and a
 * list of buttons) rather than an ARIA menu, so it works the same with every screen reader.
 */
export default function PhotoMoveMenu({ photo, photoName }: { photo: OwnerPhoto; photoName: string }) {
  const { spots, move } = usePhotoSpots();
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const listId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const targets = moveTargets(photo, spots);
  if (targets.length === 0) return null;

  function close(e: KeyboardEvent) {
    if (e.key !== "Escape" || !open) return;
    e.stopPropagation();
    setOpen(false);
    toggle.current?.focus();
  }

  async function moveTo(target: PhotoSpot) {
    setMoving(true);
    try {
      await move(photo, target);
    } finally {
      setMoving(false);
      setOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-2" onKeyDown={close}>
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Move ${photoName}`}
        onClick={() => setOpen((o) => !o)}
        disabled={moving}
        className={`${photoActionCls} self-start`}
      >
        {moving ? "Moving…" : "Move"}
      </button>
      {open && (
        <ul id={listId} aria-label={`Where to put ${photoName}`} className="flex flex-col gap-1">
          {targets.map((target) => (
            <li key={spotKey(target)}>
              <button
                type="button"
                disabled={moving}
                onClick={() => void moveTo(target)}
                className="w-full rounded-[6px] border border-[#dbe0d9] bg-white px-3 py-2 text-left font-body text-[13px] text-[#253022] transition-colors hover:bg-[#f0f5ee] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              >
                {moveLabel(target)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
