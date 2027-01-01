import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Tessa (Dec 2026): never show the same picture twice on the public pages.
const PAGES = ["app/page.tsx", "lib/site.ts", "app/about/page.tsx", "app/membership/locals/page.tsx", "app/membership/businesses/page.tsx"];

it("uses each photo only once across the public pages", () => {
  const photos = PAGES.flatMap((page) => readFileSync(page, "utf8").match(/"\/[\w/.-]+\.(?:jpe?g|avif|webp)"/gi) ?? []);
  expect(photos.length).toBeGreaterThan(20);
  expect(photos.filter((photo, i) => photos.indexOf(photo) !== i)).toEqual([]);
});
