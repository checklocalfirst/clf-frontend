// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Photo } from "@/lib/directory";
import type { PublicListing } from "@/lib/listing/public";
import BusinessDetailPage, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({ getPublicListing: vi.fn(), getPublicDiscounts: vi.fn(), getBusinessServices: vi.fn() }));

vi.mock("@/lib/listing/public", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/listing/public")>()),
  getPublicListing: mocks.getPublicListing,
}));
vi.mock("@/lib/directory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/directory")>()),
  getBusinessServices: mocks.getBusinessServices,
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

async function renderPage(l: PublicListing, services: Array<{ id: number; name: string; description: string | null }> = []) {
  mocks.getBusinessServices.mockResolvedValue(services);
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

describe("what they offer", () => {
  it("lists the offerings in order, without their search keywords or lone keywords", async () => {
    await renderPage(listing({}), [
      { id: 2, name: "Pots & Planters", description: "terracotta, ceramic" },
      { id: 1, name: "Houseplants", description: "pothos, fern" },
      { id: 3, name: "plant shop near me", description: null },
    ]);
    const items = screen.getByRole("region", { name: "What they offer" }).querySelectorAll("li");
    expect([...items].map((li) => li.textContent?.replace("·", "").trim())).toEqual(["Houseplants", "Pots & Planters"]);
    expect(screen.queryByText(/terracotta/)).toBeNull();
  });

  it("leaves the section out when there are none", async () => {
    await renderPage(listing({}), [{ id: 3, name: "plant shop near me", description: "" }]);
    expect(screen.queryByText("What they offer")).toBeNull();
  });
});

describe("listing page for search engines and link previews", () => {
  async function metadataFor(l: PublicListing) {
    mocks.getPublicListing.mockResolvedValue(l);
    return generateMetadata({ params: Promise.resolve({ slug: l.slug }) });
  }

  function jsonLd(): Record<string, unknown> {
    const script = document.querySelector("script[type='application/ld+json']");
    return JSON.parse(script?.textContent ?? "{}");
  }

  const HOURS = {
    sunday: { closed: true },
    monday: { closed: false, open: "09:00", close: "17:00" },
    tuesday: { closed: false, open: "09:00", close: "17:00" },
    wednesday: { closed: false, open: "09:00", close: "17:00" },
    thursday: { closed: false, open: "09:00", close: "17:00" },
    friday: { closed: false, open: "09:00", close: "17:00" },
    saturday: { closed: true },
  } as PublicListing["hours"];

  it("previews with the main photo, or the site's default image when there is none", async () => {
    const withPhoto = await metadataFor(listing({ has_approved_photos: true, photos: [approved(1, "listing")] }));
    expect(withPhoto.openGraph?.images).toEqual([{ url: `${STORAGE}/1.jpg` }]);

    const without = await metadataFor(listing({ has_approved_photos: false }));
    expect(without.openGraph?.images).toEqual([expect.objectContaining({ url: "/opengraph-image", width: 1200, height: 630 })]);
  });

  it("tells search engines where the business is, with a description short enough to show", async () => {
    const meta = await metadataFor(listing({ city: "Reno", state: "NV", description: "Lovely plants. ".repeat(40) }));
    expect(meta.title).toBe("Juniper Lane in Reno, NV");
    expect(meta.description?.length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/businesses/juniper-lane");
  });

  it("gives search engines the phone with its country code, and the hours when they're shown", async () => {
    await renderPage(listing({ phone: "7755550142", show_phone: true, hours: HOURS, show_hours: true }));
    const data = jsonLd();
    expect(data.telephone).toBe("+1-775-555-0142");
    expect(data.openingHoursSpecification).toEqual([
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "09:00",
        closes: "17:00",
      },
    ]);
  });

  it("leaves hidden hours and phone out of the search-engine data", async () => {
    await renderPage(listing({ phone: "7755550142", show_phone: false, hours: HOURS, show_hours: false }));
    const data = jsonLd();
    expect(data.telephone).toBeUndefined();
    expect(data.openingHoursSpecification).toBeUndefined();
  });
});
