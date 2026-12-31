import type { SingleSpot } from "@/lib/photos/model";

/** A photo showing owners what a good one for a place looks like. */
export interface ExamplePhoto {
  src: string;
  alt: string;
  /** Which part stays in view (CSS object-position); the middle without it. */
  position?: string;
}

const example = (file: string, alt: string, position?: string): ExamplePhoto => ({ src: `/listing-examples/${file}.jpg`, alt: `Example: ${alt}`, position });

// All from The Nest, Tessa's own shop, so no other business has to give permission.
const MAIN = example("main", "inside a shop, with sofas, lamps and paintings");
const FEATURE = example("outside", "the outside of a shop, with its sign");
const PORTRAIT = example("owner", "the owner smiling in front of the shop", "50% 40%");

/** The example for a place. The logo and milestones have none: the words say enough. */
export function exampleFor(spot: SingleSpot): ExamplePhoto | undefined {
  if (spot.placement === "main") return MAIN;
  if (spot.placement === "feature") return FEATURE;
  return spot.placement === "portrait" ? PORTRAIT : undefined;
}

/** Five, the fewest photos a gallery should have. */
export const GALLERY_EXAMPLES: readonly ExamplePhoto[] = [
  example("gallery-1", "hats, shoes and clothes on display"),
  example("gallery-2", "shelves full of dishes and books"),
  example("gallery-3", "coats on a rack"),
  example("gallery-4", "a green velvet sofa in the shop"),
  example("gallery-5", "a person sitting in a vintage chair"),
];
