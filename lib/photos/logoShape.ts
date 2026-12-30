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
