/**
 * Gallery order (API migration 056's companion routes: PUT …/photos/order). The page keeps
 * the gallery as a list of photo ids, first shown first; dragging a photo, or its arrow
 * buttons, makes a new list, which is sent whole.
 */

/**
 * The list with `id` put just before the photo that was at `beforeIndex` in `ids` (or at the
 * end when `beforeIndex` is `ids.length`). An id not in the list yet (a photo dragged in
 * from a spot) is inserted there.
 */
export function moveBefore(ids: readonly number[], id: number, beforeIndex: number): number[] {
  const index = Math.max(0, Math.min(beforeIndex, ids.length));
  const before = ids.slice(0, index).filter((other) => other !== id);
  const after = ids.slice(index).filter((other) => other !== id);
  return [...before, id, ...after];
}

/** The list with `id` moved one place earlier (-1) or later (+1); unchanged at either end. */
export function nudge(ids: readonly number[], id: number, step: -1 | 1): number[] {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/** Whether two orders are the same, so an unchanged drop sends nothing. */
export function sameOrder(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
