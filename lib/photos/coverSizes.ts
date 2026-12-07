/**
 * `sizes` for a photo cropped to fill a square tile (object-cover). A landscape photo is
 * scaled until its height fills the tile, so it is drawn wider than the tile: a 3:2 photo
 * in a 220px tile is 330px wide. Asking for only the tile's width makes the browser pick
 * a file that is too small and looks soft. Portrait and square photos fill by width, so
 * they need no more than the tile.
 */

/** Photos without a known size (uploaded before sizes were stored) are usually 3:2. */
const DEFAULT_ASPECT = 1.5;
/** Panoramas would ask for very large files; past this the extra width is cropped anyway. */
const MAX_FACTOR = 2;

export function coverFactor(width: number | null | undefined, height: number | null | undefined): number {
  const aspect = width && height ? width / height : DEFAULT_ASPECT;
  return Math.round(Math.min(MAX_FACTOR, Math.max(1, aspect)) * 100) / 100;
}

/**
 * The `sizes` for a square tile `desktop` wide from md up and `mobile` wide below
 * (any CSS lengths), scaled for the photo's shape.
 */
export function squareCoverSizes(
  tile: { desktop: string; mobile: string },
  photo: { width?: number | null; height?: number | null }
): string {
  const factor = coverFactor(photo.width, photo.height);
  const scale = (length: string) => (factor === 1 ? length : `calc(${length} * ${factor})`);
  return `(min-width: 768px) ${scale(tile.desktop)}, ${scale(tile.mobile)}`;
}
