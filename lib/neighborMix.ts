/**
 * The order of the home page's "Meet Your Neighbors" row: freshly shuffled on every visit,
 * with the businesses that opened the row on this device's last visits moved to the back,
 * so people see new ones first each time.
 */

const STORAGE_KEY = "clf_neighbors_seen";
/** How many businesses count as seen per visit: about what a wide screen shows at once. */
const OPENERS = 4;

/** Shuffles `items`, then puts the ones whose key is in `seen` after all the others. */
export function mixNeighbors<T extends { href: string }>(items: T[], seen: string[], random: () => number = Math.random): T[] {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  const recent = new Set(seen);
  return [...mixed.filter((b) => !recent.has(b.href)), ...mixed.filter((b) => recent.has(b.href))];
}

/** The openers of this device's last visits, newest first; [] on the server or without storage. */
export function readSeenNeighbors(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Remembers this visit's openers. Keeps at most half the row, so there are always unseen
 * businesses to open with and the oldest come round again.
 */
export function rememberNeighbors(shown: { href: string }[]): void {
  const openers = shown.slice(0, OPENERS).map((b) => b.href);
  const seen = [...openers, ...readSeenNeighbors().filter((href) => !openers.includes(href))];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seen.slice(0, Math.floor(shown.length / 2))));
  } catch {
    // No storage (private browsing): the row is still shuffled.
  }
}
