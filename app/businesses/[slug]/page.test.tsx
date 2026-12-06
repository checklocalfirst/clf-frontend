// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Photo } from "@/lib/directory";
import type { PublicListing } from "@/lib/listing/public";
import BusinessDetailPage from "./page";

const mocks = vi.hoisted(() => ({ getPublicListing: vi.fn(), getPublicDiscounts: vi.fn() }));

vi.mock("@/lib/listing/public", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/listing/public")>()),
  getPublicListing: mocks.getPublicListing,
}));
vi.mock("@/lib/business-dashboard", () => ({ getPublicDiscounts: mocks.getPublicDiscounts }));
// Page chrome that needs a browser session or router; not what these tests are about.
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SearchBar", () => ({ default: () => null }));
vi.mock("./_components/ListingIntro", () => ({ default: () => null }));
vi.mock("./_components/TrackPageView", () => ({ default: () => null }));
// The owner's upload prompt checks the session in the browser; it has its own tests.
vi.mock("@/components/listing/OwnerPhotoPrompt", () => ({ default: () => null }));

afterEach(cleanup);

const STORAGE = "https://example.supabase.co/storage/v1/object/public/business-photos/9";

function approved(id: number, photo_type: string, extra: Partial<Photo> = {}): Photo {
  return {
    id,
    business_id: 9,
    photo_url: `${STORAGE}/${id}.jpg`,
    photo_type,
    display_order: id,
    approved: true,
    width: 2400,
    height: 1600,
    ...extra,
  } as Photo;
}

function listing(extra: Partial<PublicListing>): PublicListing {
  return { id: 9, name: "Juniper Lane", slug: "juniper-lane", business_tier: "basic", ...extra } as PublicListing;
}

async function renderPage(l: PublicListing) {
  mocks.getPublicListing.mockResolvedValue(l);
  mocks.getPublicDiscounts.mockResolvedValue([]);
  render(await BusinessDetailPage({ params: Promise.resolve({ slug: l.slug }) }));
}

describe("listing page hero", () => {
  it("shows the main photo when it's the only one (this used to show nothing at all)", async () => {
    await renderPage(listing({ has_approved_photos: true, photos: [approved(1, "listing")] }));
    expect(screen.getByAltText("Photo of Juniper Lane")).toBeTruthy();
    expect(screen.queryByText("Photos coming soon")).toBeNull();
  });

  it("starts with the first gallery photo when there's no main photo, and doesn't repeat it", async () => {
    await renderPage(listing({ has_approved_photos: true, photos: [approved(2, "gallery"), approved(3, "gallery")] }));
    expect(screen.getByAltText("Photo of Juniper Lane").getAttribute("src")).toContain(encodeURIComponent(`${STORAGE}/2.jpg`));
    const gallery = screen.getAllByAltText(/gallery photo/);
    expect(gallery).toHaveLength(1);
    expect(gallery[0].getAttribute("src")).toContain(encodeURIComponent(`${STORAGE}/3.jpg`));
  });

  it("shows 'Photo in review' once in place of the hero when nothing is approved yet", async () => {
    await renderPage(listing({ has_approved_photos: false, has_photos_in_review: true }));
    expect(screen.getAllByText("Photo in review")).toHaveLength(1);
    expect(screen.queryByAltText("Photo of Juniper Lane")).toBeNull();
  });

  it("shows 'Photos coming soon' once when there are no photos at all", async () => {
    await renderPage(listing({ has_approved_photos: false, has_photos_in_review: false }));
    expect(screen.getAllByText("Photos coming soon")).toHaveLength(1);
  });
});
