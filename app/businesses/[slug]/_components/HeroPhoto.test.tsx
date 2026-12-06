// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { CardPhoto } from "@/lib/directory";
import HeroPhoto from "./HeroPhoto";

afterEach(cleanup);

const URL_BASE = "https://example.supabase.co/storage/v1/object/public/business-photos/9";
const photo = (width: number | null, height: number | null, blur: string | null = null): CardPhoto => ({
  url: `${URL_BASE}/a.jpg`,
  width,
  height,
  blur_data_url: blur,
});

function renderHero(p: CardPhoto | null, { pilot = false, inReview = false } = {}) {
  return render(<HeroPhoto name="Juniper Lane" photo={p} pilot={pilot} listing={{ has_photos_in_review: inReview }} />);
}

const frame = (container: HTMLElement) => container.querySelector("[data-hero-fit]");
const backdrop = (container: HTMLElement) => container.querySelector("[data-hero-backdrop]");

describe("HeroPhoto", () => {
  it("fills the band with a wide photo, loaded first", () => {
    const { container } = renderHero(photo(2400, 1600));
    expect(frame(container)?.getAttribute("data-hero-fit")).toBe("cover");
    const img = screen.getByAltText("Photo of Juniper Lane");
    expect(img.className).toContain("object-cover");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(backdrop(container)).toBeNull();
  });

  it("shows a portrait whole, over a blurred copy made from its stored preview", () => {
    const blur = "data:image/jpeg;base64,AAAA";
    const { container } = renderHero(photo(1600, 2400, blur));
    expect(frame(container)?.getAttribute("data-hero-fit")).toBe("contain");
    expect(screen.getByAltText("Photo of Juniper Lane").className).toContain("object-contain");
    expect(screen.getByAltText("Photo of Juniper Lane").getAttribute("sizes")).toBe("(min-width: 768px) 373px, 160px");
    // The backdrop is the inline preview, not a second download, and hidden from screen readers.
    expect(backdrop(container)?.getAttribute("src")).toBe(blur);
    expect(backdrop(container)?.getAttribute("aria-hidden")).toBe("true");
  });

  it("without a stored preview, the backdrop is the smallest optimised size", () => {
    const { container } = renderHero(photo(1400, 1400));
    const src = backdrop(container)?.getAttribute("src") ?? "";
    expect(src).toContain("/_next/image?");
    expect(src).toContain("w=128");
  });

  it("puts the pilot badge over the photo for pilot businesses only", () => {
    renderHero(photo(2400, 1600), { pilot: true });
    expect(screen.getByAltText("Pilot Business")).toBeTruthy();
    cleanup();
    renderHero(photo(2400, 1600));
    expect(screen.queryByAltText("Pilot Business")).toBeNull();
  });

  it("with no approved photo, shows the placeholder once: in review", () => {
    const { container } = renderHero(null, { inReview: true });
    expect(screen.getAllByText("Photo in review")).toHaveLength(1);
    expect(container.querySelector("img")).toBeNull();
  });

  it("with no approved photo, shows the placeholder once: coming soon", () => {
    renderHero(null);
    expect(screen.getAllByText("Photos coming soon")).toHaveLength(1);
  });
});
