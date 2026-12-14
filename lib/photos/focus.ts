/**
 * Where a photo's frame centers it (API migration 056). Frames on the listing crop any
 * photo that isn't their shape (the gallery's squares, the owner portrait, the hero band);
 * the focal point is the spot in the photo, in percent across and down, that the crop keeps
 * in view. Null (or missing, from an older API) means the middle, as before.
 */
import type { CSSProperties } from "react";

export interface FocalPoint {
  /** 0 = left edge, 100 = right edge. */
  x: number;
  /** 0 = top edge, 100 = bottom edge. */
  y: number;
}

export const CENTER: FocalPoint = { x: 50, y: 50 };

/** The focal columns as the API sends them. */
export interface FocalColumns {
  focal_x?: number | null;
  focal_y?: number | null;
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** The photo's focal point, or null when it uses the middle. */
export function focalPointOf(photo: FocalColumns | null | undefined): FocalPoint | null {
  const x = photo?.focal_x;
  const y = photo?.focal_y;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: clamp(x), y: clamp(y) };
}

/** The CSS object-position for a cropped (object-cover) photo; undefined keeps the middle. */
export function objectPositionOf(photo: FocalColumns | null | undefined): string | undefined {
  const point = focalPointOf(photo);
  if (!point || (point.x === 50 && point.y === 50)) return undefined;
  return `${point.x}% ${point.y}%`;
}

/** A style prop for a cropped photo: empty when it uses the middle, so nothing changes for older photos. */
export function focusStyle(photo: FocalColumns | null | undefined): CSSProperties | undefined {
  const position = objectPositionOf(photo);
  return position ? { objectPosition: position } : undefined;
}

/** The columns to send for a point: rounded whole percents, or both null for the middle. */
export function focalColumns(point: FocalPoint | null): { focal_x: number | null; focal_y: number | null } {
  if (!point) return { focal_x: null, focal_y: null };
  const x = Math.round(clamp(point.x));
  const y = Math.round(clamp(point.y));
  return x === 50 && y === 50 ? { focal_x: null, focal_y: null } : { focal_x: x, focal_y: y };
}

/**
 * How far a photo shown with object-fit: cover overflows its frame, in frame pixels, along
 * each side: the room there is to slide it. 0 on a side where it fits exactly.
 */
export function coverOverflow(natural: { width: number; height: number }, frame: { width: number; height: number }) {
  if (natural.width <= 0 || natural.height <= 0 || frame.width <= 0 || frame.height <= 0) return { x: 0, y: 0 };
  const scale = Math.max(frame.width / natural.width, frame.height / natural.height);
  return { x: Math.max(0, natural.width * scale - frame.width), y: Math.max(0, natural.height * scale - frame.height) };
}

/**
 * The focal point after dragging the photo by (dx, dy) frame pixels. Dragging the photo
 * right shows more of its left side, so x goes down. A side with no overflow doesn't move.
 */
export function dragFocalPoint(start: FocalPoint, delta: { dx: number; dy: number }, overflow: { x: number; y: number }): FocalPoint {
  return {
    x: overflow.x > 0 ? clamp(start.x - (delta.dx / overflow.x) * 100) : start.x,
    y: overflow.y > 0 ? clamp(start.y - (delta.dy / overflow.y) * 100) : start.y,
  };
}
