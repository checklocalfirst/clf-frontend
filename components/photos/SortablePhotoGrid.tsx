"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { PHOTO_DRAG_TYPE } from "@/lib/photos/usePhotoDrop";

const carriesPhoto = (e: DragEvent) => Array.from(e.dataTransfer.types).includes(PHOTO_DRAG_TYPE);
const carriesFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

/**
 * A grid of photos in the order the listing shows them, that photos can be dragged into
 * and around: drop a photo on the left half of a tile to put it before that tile, on the
 * right half to put it after, or on the empty space at the end to put it last. A bar shows
 * where it will land. Photos dragged in from elsewhere on the page (a spot) land the same
 * way. Each tile is given by `renderItem`, which should also offer buttons that do the same
 * (keyboards, screen readers and phones don't drag).
 */
export default function SortablePhotoGrid<T extends { id: number }>({
  items,
  renderItem,
  onDrop,
  onFiles,
  label,
  empty,
  before,
  after,
  className = "grid grid-cols-2 gap-4 sm:grid-cols-3",
}: {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  /** A photo (by id) was dropped so that it lands before the item now at `beforeIndex`. */
  onDrop: (photoId: number, beforeIndex: number) => void;
  /** Photo files dropped from the computer, to land before the item now at `beforeIndex`. Without it, files aren't accepted. */
  onFiles?: (files: File[], beforeIndex: number) => void;
  /** Names the list for screen readers ("Gallery, in listing order"). */
  label: string;
  /** Shown instead of the grid when there are no photos; still a drop target. */
  empty?: ReactNode;
  /** Other <li>s in the same grid, before and after the photos. The grid then shows even without photos. */
  before?: ReactNode;
  after?: ReactNode;
  className?: string;
}) {
  // Where a drop would land right now (an index from 0 to items.length), while dragging over.
  const [target, setTarget] = useState<number | null>(null);

  const accepts = (e: DragEvent) => carriesPhoto(e) || (onFiles !== undefined && carriesFiles(e));

  function over(e: DragEvent<HTMLElement>, index: number) {
    if (!accepts(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = carriesPhoto(e) ? "move" : "copy";
    if (target !== index) setTarget(index);
  }

  function drop(e: DragEvent<HTMLElement>, index: number) {
    if (!accepts(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setTarget(null);
    if (!carriesPhoto(e)) {
      const files = Array.from(e.dataTransfer.files);
      if (onFiles && files.length > 0) onFiles(files, index);
      return;
    }
    const id = Number(e.dataTransfer.getData(PHOTO_DRAG_TYPE));
    if (Number.isInteger(id) && id > 0) onDrop(id, index);
  }

  // On a tile: before it when over its left half, after it when over its right half.
  const sideOf = (e: DragEvent<HTMLElement>, index: number) => {
    const box = e.currentTarget.getBoundingClientRect();
    return e.clientX > box.left + box.width / 2 ? index + 1 : index;
  };

  const zoneProps = {
    onDragOver: (e: DragEvent<HTMLElement>) => over(e, items.length),
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(null);
    },
    onDrop: (e: DragEvent<HTMLElement>) => drop(e, target ?? items.length),
  };

  if (items.length === 0 && !before && !after) {
    return (
      <div
        {...zoneProps}
        className={`rounded-[12px] border-2 border-dashed p-6 text-center transition-colors ${target !== null ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9]"}`}
      >
        {empty}
      </div>
    );
  }

  return (
    <ul {...zoneProps} aria-label={label} className={`${className} min-h-[80px] rounded-[12px] ${target !== null ? "bg-[#f0f5ee]" : ""}`}>
      {before}
      {items.map((item, index) => (
        <li
          key={item.id}
          onDragOver={(e) => over(e, sideOf(e, index))}
          onDrop={(e) => drop(e, sideOf(e, index))}
          className="relative"
          data-photo-id={item.id}
        >
          {target === index && <DropBar side="left" />}
          {target === index + 1 && index === items.length - 1 && <DropBar side="right" />}
          {renderItem(item, index)}
        </li>
      ))}
      {after}
    </ul>
  );
}

/** The bar that shows where a dragged photo will land. */
function DropBar({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 bottom-0 z-10 w-[4px] rounded-full bg-[#2c4a34] ${side === "left" ? "-left-[10px]" : "-right-[10px]"}`}
    />
  );
}
