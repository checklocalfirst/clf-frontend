"use client";

import { useEffect, useState, type DragEvent } from "react";

/**
 * Drag and drop for photos: files dropped from the computer, and approved photos dragged
 * from one spot to another (PLAN §13). Dragging is a shortcut only. Every drop has a button
 * that does the same ("Choose photos", "Move"), which is what keyboard, screen-reader and
 * most phone users get.
 */

/** The drag data type for an approved photo being moved: its id, as text. */
export const PHOTO_DRAG_TYPE = "application/x-clf-photo";

/** Spread onto an approved photo's element to let it be dragged onto a spot or the gallery. */
export function photoDragProps(photoId: number) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.setData(PHOTO_DRAG_TYPE, String(photoId));
      e.dataTransfer.effectAllowed = "move";
    },
  };
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
const hasPhoto = (e: DragEvent) => Array.from(e.dataTransfer.types).includes(PHOTO_DRAG_TYPE);

/**
 * Makes an element a drop target. `onFiles` gets dropped files; `onPhoto`, when given, gets
 * the id of an approved photo dragged from elsewhere on the page. `dragging` is true while
 * something droppable is over it, for a highlight.
 */
export function usePhotoDrop({
  onFiles,
  onPhoto,
  disabled = false,
}: {
  onFiles?: (files: File[]) => void;
  onPhoto?: (photoId: number) => void;
  disabled?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const accepts = (e: DragEvent) => (onFiles !== undefined && hasFiles(e)) || (onPhoto !== undefined && hasPhoto(e));

  const dropProps = {
    onDragOver(e: DragEvent<HTMLElement>) {
      if (!accepts(e)) return;
      e.preventDefault(); // without this the browser opens a dropped file instead
      if (!disabled) setDragging(true);
    },
    onDragLeave(e: DragEvent<HTMLElement>) {
      // dragleave also fires when moving onto a child element; only reset when leaving the zone.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop(e: DragEvent<HTMLElement>) {
      if (!accepts(e)) return;
      e.preventDefault();
      // A spot inside another drop target (the gallery) shouldn't trigger both.
      e.stopPropagation();
      setDragging(false);
      if (disabled) return;
      if (onPhoto && hasPhoto(e)) {
        const id = Number(e.dataTransfer.getData(PHOTO_DRAG_TYPE));
        if (Number.isInteger(id) && id > 0) onPhoto(id);
        return;
      }
      const files = Array.from(e.dataTransfer.files);
      if (onFiles && files.length > 0) onFiles(files);
    },
  };

  return { dragging, dropProps };
}

/**
 * While mounted, a photo file dropped anywhere on the page that isn't a drop target is
 * ignored, instead of the browser leaving the page to show the file. Drop targets
 * (usePhotoDrop, SortablePhotoGrid) handle their own drops first.
 */
export function useIgnoreStrayFileDrops() {
  useEffect(() => {
    const carriesFiles = (e: globalThis.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const stop = (e: globalThis.DragEvent) => {
      if (carriesFiles(e)) e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);
}
