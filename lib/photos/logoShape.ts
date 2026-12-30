import type { CSSProperties } from "react";
import { focalColumns, MAX_ZOOM, type FocalPoint } from "./focus";

/**
 * Whether a logo is already a solid round or oval badge cut out of a see-through background.
 * Inside our white circle such a logo looks like a ring within a ring, so it's shown on its own.
 * `rgba` is the picture's pixels (canvas ImageData), at any small size.
 */
export function isRoundBadge(rgba: ArrayLike<number>, width: number, height: number): boolean {
  if (width < 8 || height < 8) return false;
  const alphaAt = (x: number, y: number) => rgba[(y * width + x) * 4 + 3];
  const corners = [alphaAt(0, 0), alphaAt(width - 1, 0), alphaAt(0, height - 1), alphaAt(width - 1, height - 1)];
  if (corners.some((alpha) => alpha > 25)) return false;

  // Nearly everything inside the oval that touches the picture's edges must be solid. Checked
  // a little inside the edge, because badges often have a rough or scalloped outline.
  let inside = 0;
  let solid = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5) / (width / 2) - 1;
      const dy = (y + 0.5) / (height / 2) - 1;
      if (dx * dx + dy * dy > 0.85) continue;
      inside++;
      if (alphaAt(x, y) > 200) solid++;
    }
  }
  return solid / inside > 0.95;
}

/** The logo's picture area, as a share of its round frame's width. */
export const LOGO_BOX = 0.82;

/**
 * Where a logo sits in its round frame when nobody has adjusted it: many logo files have
 * blank space on one side, so the drawn part is centered, and enlarged if it has room to be.
 * Null when there's nothing to do, or when the background is a color (moving it would show
 * the frame behind it).
 *
 * `rgba` is the logo drawn whole into a `size` x `size` square, as the frame draws it. The
 * point is in percent of that square: the spot that goes in the middle of the frame.
 */
export function centerOfLogo(rgba: ArrayLike<number>, size: number): FocalPoint | null {
  let left = size;
  let right = -1;
  let top = size;
  let bottom = -1;
  const inked = (x: number, y: number) => {
    const i = (y * size + x) * 4;
    // On the white frame: how far the darkest channel is from white, less where see-through.
    return (255 - Math.min(rgba[i], rgba[i + 1], rgba[i + 2])) * (rgba[i + 3] / 255) > 40;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inked(x, y)) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  // A solid block of color has ink in all four corners.
  if (inked(left, top) && inked(right, top) && inked(left, bottom) && inked(right, bottom)) return null;

  const width = (right - left + 1) / size;
  const height = (bottom - top + 1) / size;
  // The corners of the drawn part stay just inside the circle.
  const room = (0.44 / LOGO_BOX) / (Math.hypot(width, height) / 2);
  const point = {
    x: Math.round(((left + right + 1) / 2 / size) * 100),
    y: Math.round(((top + bottom + 1) / 2 / size) * 100),
    zoom: Math.round(Math.min(MAX_ZOOM, Math.max(1, room)) * 100) / 100,
  };
  const alreadyThere = Math.abs(point.x - 50) <= 1 && Math.abs(point.y - 50) <= 1 && point.zoom < 1.05;
  return alreadyThere ? null : point;
}

/** The style that puts `point` of a logo in the middle of its frame, enlarged by its zoom. */
export function logoStyle(point: FocalPoint | null): CSSProperties | undefined {
  if (!point) return undefined;
  const zoom = point.zoom ?? 1;
  if (point.x === 50 && point.y === 50 && zoom === 1) return undefined;
  return { transform: `translate(${(50 - point.x) * zoom}%, ${(50 - point.y) * zoom}%) scale(${zoom})` };
}

/**
 * What to save for a logo. Null goes back to centering by itself; a point is always written
 * out, even the plain middle, because for a logo "nothing saved" means "center it for me".
 */
export function logoColumns(point: FocalPoint | null) {
  if (!point) return focalColumns(null);
  const { focal_zoom } = focalColumns({ ...point, x: 0 });
  const percent = (value: number) => Math.round(Math.min(100, Math.max(0, value)));
  return { focal_x: percent(point.x), focal_y: percent(point.y), focal_zoom };
}

const BADGE_SAMPLE = 48;
const CENTER_SAMPLE = 120;

export interface LogoLook {
  badge: boolean;
  /** Where it goes when nobody has adjusted it (centerOfLogo). */
  auto: FocalPoint | null;
}

/** Looks at a loaded logo's pixels. When the browser can't read them, it's shown as it is. */
export function lookAtLogo(img: HTMLImageElement): LogoLook {
  const plain = { badge: false, auto: null };
  try {
    const read = (size: number, whole: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      const fit = size / Math.max(img.naturalWidth, img.naturalHeight, 1);
      const [w, h] = whole ? [img.naturalWidth * fit, img.naturalHeight * fit] : [size, size];
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      return ctx.getImageData(0, 0, size, size).data;
    };
    const stretched = read(BADGE_SAMPLE, false);
    if (!stretched) return plain;
    if (isRoundBadge(stretched, BADGE_SAMPLE, BADGE_SAMPLE)) return { badge: true, auto: null };
    const drawn = read(CENTER_SAMPLE, true);
    return { badge: false, auto: drawn && centerOfLogo(drawn, CENTER_SAMPLE) };
  } catch {
    return plain;
  }
}
