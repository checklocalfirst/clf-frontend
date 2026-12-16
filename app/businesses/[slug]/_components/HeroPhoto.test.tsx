// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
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

function renderHero(p: CardPhoto | null, { pilot = false, inReview = false, beside }: { pilot?: boolean; inReview?: boolean; beside?: ReactNode } = {}) {
  return render(<HeroPhoto name="Juniper Lane" photo={p} pilot={pilot} listing={{ has_photos_in_review: inReview }} beside={beside} />);
}

const frame = (container: HTMLElement) => container.querySelector("[data-hero]");

describe("HeroPhoto", () => {
  it("runs a wide photo across the page, loaded first, at the page's width", () => {
    const { container } = renderHero(photo(2400, 1600));
    expect(frame(container)?.getAttribute("data-hero")).toBe("wide");
    const img = screen.getByAltText("Photo of Juniper Lane");
    expect(img.className).toContain("object-cover");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(img.getAttribute("sizes")).toBe("(min-width: 768px) calc(100vw - 128px), calc(100vw - 32px)");
  });

  it("a wide photo has nothing beside it, even when given something", () => {
    renderHero(photo(2400, 1600), { beside: <p>Call us</p> });
    expect(screen.queryByText("Call us")).toBeNull();
  });

  it("fills a tall frame with a portrait, the details beside it: no blurred copy", () => {
    const { container } = renderHero(photo(1600, 2400, "data:image/jpeg;base64,AAAA"), { beside: <p>Call us</p> });
    expect(frame(container)?.getAttribute("data-hero")).toBe("tall");
    const img = screen.getByAltText("Photo of Juniper Lane");
    expect(img.className).toContain("object-cover");
    expect(img.getAttribute("sizes")).toBe("(min-width: 768px) calc((100vw - 184px) * 2 / 3), calc(100vw - 32px)");
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(screen.getByText("Call us")).toBeTruthy();
  });

  it("a photo without a stored size gets the tall frame", () => {
    const { container } = renderHero(photo(null, null));
    expect(frame(container)?.getAttribute("data-hero")).toBe("tall");
  });

  it("keeps the saved focal point in view", () => {
    renderHero({ ...photo(1600, 2400), focal_x: 30, focal_y: 80 });
    expect((screen.getByAltText("Photo of Juniper Lane") as HTMLImageElement).style.objectPosition).toBe("30% 80%");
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
