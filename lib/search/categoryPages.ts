/**
 * What the category pages (app/categories/[slug]) say, and which of them search engines
 * should list. Categories live in the database, so one without an entry here still gets a
 * page, named after the category.
 */
import type { CategoryTile } from "@/components/search/CategoryNav";
import type { Category } from "@/lib/directory";
import type { Nearby } from "./nearby";
import { searchHref } from "./paging";

/**
 * A category with fewer businesses than this still works, but asks search engines not to
 * list it: a page with one or two cards has little to show someone arriving from Google.
 */
export const MIN_LISTED_BUSINESSES = 3;

/** One or two sentences under each page's heading. True of the category, not of one shop. */
const INTROS: Record<string, string> = {
  "clothing-and-apparel":
    "Vintage finds, kids' clothes, handmade accessories and local tees, from independent shops and makers around Reno.",
  "home-decor-and-furniture":
    "Furniture, art, candles and one-of-a-kind pieces for your home, from locally owned shops and designers around Reno.",
  "gifts-and-specialty":
    "Need a gift? Check here before you order one. These locally owned shops and makers around Reno have handmade, unusual and personal gifts for all kinds of people.",
  "art-and-design":
    "Original art, photography, calligraphy and custom work by artists and makers who live around here.",
  "jewelry-and-accessories":
    "Handmade, vintage and custom jewelry from local artists and independent shops around Reno.",
  "plants-and-garden": "Houseplants, flowers and help for your garden, from locally owned businesses around Reno.",
  "sustainable-living":
    "Refills, secondhand finds and goods made with less waste, from locally owned shops around Reno.",
  "beauty-and-wellness":
    "Hair, skin, bodywork and natural body care from independent studios, salons and makers around Reno.",
  "food-and-drink": "Local coffee, tea, baked goods, pantry treats and places to eat, all independently owned.",
  "kids-and-family": "Clothes, toys, gifts and care for kids and families, from locally owned businesses around Reno.",
  "home-and-property":
    "Local people who clean, repair and take care of homes around Reno, Tahoe and the Carson Valley.",
  "personal-and-creative":
    "Photographers, artists, calligraphers and other local people who make something just for you or your event.",
  "professional-services": "Independent local help with your business, your money and your technology.",
  pets: "Treats, toys and gifts for pets and their people, from locally owned businesses around Reno.",
  "books-games-media": "Books, games and puzzles from locally owned shops around Reno.",
  "auto-and-transportation": "Oil changes, repairs and care for your car, from locally owned businesses around Reno.",
  "fitness-and-movement": "Yoga, Pilates and other ways to move, at locally owned studios around Reno.",
  "education-and-classes": "Workshops, classes and hands-on things to learn at locally owned businesses around Reno.",
};

export interface CategoryPageCopy {
  /** The page's h1 and title. Some businesses are in Sparks, Tahoe or Carson, so "Nearby". */
  heading: string;
  intro: string;
}

export function categoryPageCopy(category: Pick<Category, "name" | "slug">): CategoryPageCopy {
  return {
    heading: `${category.name} in Reno & Nearby`,
    intro: INTROS[category.slug] ?? `${category.name} from locally owned businesses in Reno and nearby.`,
  };
}

/** The businesses in a category, in the order given. */
export function inCategory<T extends { categories?: Category[] }>(businesses: T[], slug: string): T[] {
  return businesses.filter((b) => b.categories?.some((c) => c.slug === slug));
}

// `current` marks the page being shown: the category being browsed, or "All Businesses"
// when nothing narrows the list.
// A location filter stays on from one category to the next.
export function categoryTiles(categories: Category[], current: string | null, nearby?: Nearby): CategoryTile[] {
  return [
    { label: "All Businesses", slug: null, href: searchHref({ nearby, all: true }), current: current === "" },
    ...categories.map((c) => ({
      label: c.name,
      slug: c.slug,
      href: searchHref({ category: c.slug, nearby }),
      current: current === c.slug,
    })),
  ];
}
