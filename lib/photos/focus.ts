/**
 * How a photo sits in its frame (API migrations 056 and 057). Frames on the listing crop any
 * photo that isn't their shape (the gallery's squares, the owner portrait, the hero band).
 * The focal point is the spot in the photo, in percent across and down, that the crop keeps
 * in view; the zoom enlarges the photo around that spot, so even a photo that's already the
 * frame's shape can be moved inside it. Null (or missing, from an older API) means the
 * middle, not zoomed, as before.
 */
import type { CSSProperties } from "react";

export interface FocalPoint {
  /** 0 = left edge, 100 = right edge. */
  x: number;
  /** 0 = top edge, 100 = bottom edge. */
  y: number;
  /** 1 = not zoomed, up to MAX_ZOOM. Missing means 1. */
  zoom?: number;
}

export const CENTER: FocalPoint = { x: 50, y: 50, zoom: 1 };
export const MAX_ZOOM = 3;

/** The framing columns as the API sends them. */
export interface FocalColumns {
  focal_x?: number | null;
  focal_y?: number | null;
  /** 100-400 (API 057); null = not zoomed. */
  focal_zoom?: number | null;
}

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const zoomOf = (point: FocalPoint) => clamp(point.zoom ?? 1, 1, 4);

/** The photo's framing, or null when it uses the middle, not zoomed. */
export function focalPointOf(photo: FocalColumns | null | undefined): FocalPoint | null {
  const x = photo?.focal_x;
  const y = photo?.focal_y;
  const zoom = typeof photo?.focal_zoom === "number" && Number.isFinite(photo.focal_zoom) ? clamp(photo.focal_zoom / 100, 1, 4) : 1;
  const placed = typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y);
  if (!placed && zoom === 1) return null;
  return { x: placed ? clamp(x) : 50, y: placed ? clamp(y) : 50, zoom };
}

/**
 * The style for a cropped (object-cover) photo inside an overflow-hidden frame: where it's
 * positioned, and how far it's zoomed around that spot. Undefined for the middle, not
 * zoomed, so nothing changes for older photos. Scaling around the focal point never shows
 * the frame's background: the photo still covers the whole frame.
 */
export function focusStyle(photo: FocalColumns | null | undefined): CSSProperties | undefined {
  const point = focalPointOf(photo);
  if (!point) return undefined;
  return pointStyle(point);
}

/** The same, for a point being chosen (the Adjust window). */
export function pointStyle(point: FocalPoint): CSSProperties | undefined {
  const zoom = zoomOf(point);
  const centered = point.x === 50 && point.y === 50;
  if (centered && zoom === 1) return undefined;
  const position = `${point.x}% ${point.y}%`;
  return zoom === 1 ? { objectPosition: position } : { objectPosition: position, transform: `scale(${zoom})`, transformOrigin: position };
}

/** The columns to send for a point: whole numbers, or nulls for the middle, not zoomed. */
export function focalColumns(point: FocalPoint | null): { focal_x: number | null; focal_y: number | null; focal_zoom: number | null } {
  if (!point) return { focal_x: null, focal_y: null, focal_zoom: null };
  const x = Math.round(clamp(point.x));
  const y = Math.round(clamp(point.y));
  const zoom = Math.round(zoomOf(point) * 100);
  if (zoom <= 100) return x === 50 && y === 50 ? { focal_x: null, focal_y: null, focal_zoom: null } : { focal_x: x, focal_y: y, focal_zoom: null };
  return { focal_x: x, focal_y: y, focal_zoom: zoom };
}

/**
 * How far, in frame pixels, the photo's visible part moves as the focal point goes from 0 to
 * 100 along each side: the photo's overflow when it covers the frame, plus what the zoom
 * adds. 0 on a side where there's nothing to move (same shape as the frame, not zoomed).
 */
export function panRange(natural: { width: number; height: number }, frame: { width: number; height: number }, zoom = 1) {
  if (natural.width <= 0 || natural.height <= 0 || frame.width <= 0 || frame.height <= 0) return { x: 0, y: 0 };
  const scale = Math.max(frame.width / natural.width, frame.height / natural.height);
  const overflowX = Math.max(0, natural.width * scale - frame.width);
  const overflowY = Math.max(0, natural.height * scale - frame.height);
  return { x: zoom * overflowX + (zoom - 1) * frame.width, y: zoom * overflowY + (zoom - 1) * frame.height };
}

/**
 * The focal point after dragging the photo by (dx, dy) frame pixels. Dragging the photo
 * right shows more of its left side, so x goes down. A side with nothing to move stays put.
 */
export function dragFocalPoint(start: FocalPoint, delta: { dx: number; dy: number }, range: { x: number; y: number }): FocalPoint {
  return {
    ...start,
    x: range.x > 0 ? clamp(start.x - (delta.dx / range.x) * 100) : start.x,
    y: range.y > 0 ? clamp(start.y - (delta.dy / range.y) * 100) : start.y,
  };
}
