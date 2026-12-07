import { describe, expect, it } from "vitest";
import { Dumbbell, PawPrint } from "lucide-react";
import { DEFAULT_CATEGORY_ICON, categoryIcon } from "./categoryIcons";

// The categories seeded in clf-dev (GET /categories); each has its own icon.
const SEEDED_SLUGS = [
  "fitness-and-movement", "clothing-and-apparel", "home-decor-and-furniture", "gifts-and-specialty",
  "art-and-design", "jewelry-and-accessories", "plants-and-garden", "sustainable-living",
  "beauty-and-wellness", "food-and-drink", "services-and-more", "kids-and-family", "books-games-media",
  "pets", "outdoor-and-recreation", "home-and-property", "auto-and-transportation",
  "professional-services", "personal-and-creative", "education-and-classes",
];

describe("categoryIcon", () => {
  it("has an icon for every seeded category", () => {
    for (const slug of SEEDED_SLUGS) expect(categoryIcon(slug), slug).not.toBe(DEFAULT_CATEGORY_ICON);
    expect(categoryIcon("fitness-and-movement")).toBe(Dumbbell);
    expect(categoryIcon("pets")).toBe(PawPrint);
  });

  it("falls back to a tag for a category added later", () => {
    expect(categoryIcon("something-new")).toBe(DEFAULT_CATEGORY_ICON);
  });
});
