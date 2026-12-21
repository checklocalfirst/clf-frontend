/**
 * Nearby search: where the shopper is (their device's location, or an area they picked) and
 * how far they'll go. It lives in the URL, so it survives a new search, a category and Back:
 *   /search?lat=39.514&lng=-119.804            their device's location
 *   /search?near=midtown-reno&within=5         a picked area
 */

export interface Point {
  lat: number;
  lng: number;
}

export interface Nearby extends Point {
  miles: number;
  /** Set when an area was picked instead of sharing a location. */
  area?: Area;
}

export interface Area extends Point {
  slug: string;
  name: string;
}

/** Distances offered, in miles. */
export const DISTANCES = [2, 5, 10, 30, 60] as const;
export const DEFAULT_MILES = 30;

/** The middle of each area, roughly. North to south within Reno and Sparks, then farther out. */
export const AREAS: readonly Area[] = [
  { slug: "downtown-reno", name: "Downtown Reno", lat: 39.5268, lng: -119.8113 },
  { slug: "midtown-reno", name: "Midtown Reno", lat: 39.5142, lng: -119.8042 },
  { slug: "northwest-reno", name: "Northwest Reno", lat: 39.5354, lng: -119.8574 },
  { slug: "south-reno", name: "South Reno", lat: 39.4252, lng: -119.7605 },
  { slug: "north-valleys", name: "North Valleys", lat: 39.6412, lng: -119.8735 },
  { slug: "sparks", name: "Sparks", lat: 39.5349, lng: -119.7527 },
  { slug: "spanish-springs", name: "Spanish Springs", lat: 39.6491, lng: -119.7073 },
  { slug: "sun-valley", name: "Sun Valley", lat: 39.5963, lng: -119.776 },
  { slug: "carson-city", name: "Carson City", lat: 39.1638, lng: -119.7674 },
  { slug: "minden-gardnerville", name: "Minden & Gardnerville", lat: 38.948, lng: -119.757 },
  { slug: "virginia-city", name: "Virginia City", lat: 39.3096, lng: -119.6496 },
  { slug: "incline-village", name: "Incline Village", lat: 39.2513, lng: -119.973 },
  { slug: "tahoe-city", name: "Tahoe City", lat: 39.1689, lng: -120.1435 },
  { slug: "truckee", name: "Truckee", lat: 39.328, lng: -120.1833 },
];

/** Three decimals is about a block: close enough to sort shops, and a shared link doesn't give away a home. */
export function roundPoint({ lat, lng }: Point): Point {
  return { lat: Number(lat.toFixed(3)), lng: Number(lng.toFixed(3)) };
}

/** The nearby filter in a /search URL; undefined when there is none, or it makes no sense. */
export function parseNearby(params: { near?: string; lat?: string; lng?: string; within?: string }): Nearby | undefined {
  const miles = DISTANCES.find((d) => String(d) === params.within) ?? DEFAULT_MILES;

  const area = AREAS.find((a) => a.slug === params.near);
  if (area) return { lat: area.lat, lng: area.lng, miles, area };

  if (!params.lat || !params.lng) return undefined;
  const lat = Number(params.lat);
  const lng = Number(params.lng);
  // Not a place on Earth (or not a number): the API would ignore it, so show no location filter.
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return undefined;
  return { lat, lng, miles };
}

const NEAR_ME_WORDS = /\s*\b(?:near ?me|nearby|near ?by|close to me|around me)\s*$/i;

/** "coffee near me" -> "coffee", asking for a location; other searches come back as typed. */
export function splitNearMe(typed: string): { q: string; nearMe: boolean } {
  const nearMe = NEAR_ME_WORDS.test(typed);
  return { q: nearMe ? typed.replace(NEAR_ME_WORDS, "").trim() : typed, nearMe };
}

export type LocationProblem = "unsupported" | "denied" | "failed";

/** Asks the browser for the shopper's location (it asks them first). Rejects with a LocationProblem. */
export function currentPoint(): Promise<Point> {
  return new Promise((resolve, reject: (problem: LocationProblem) => void) => {
    if (!navigator.geolocation) {
      reject("unsupported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(roundPoint({ lat: coords.latitude, lng: coords.longitude })),
      (error) => reject(error.code === error.PERMISSION_DENIED ? "denied" : "failed"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60 * 1000 }
    );
  });
}
