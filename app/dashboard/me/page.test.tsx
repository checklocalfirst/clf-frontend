// @vitest-environment jsdom
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Business, Photo } from "@/lib/directory";
import type { OwnerPhoto } from "@/lib/photos/model";
import MyListingPreviewPage from "./page";

const state = vi.hoisted(() => ({
  business: null as unknown as Business,
  ownerPhotos: [] as OwnerPhoto[],
  publicPhotos: [] as Photo[],
}));

vi.mock("@/components/dashboard/BusinessContext", () => ({ useBusiness: () => ({ business: state.business }) }));
vi.mock("@/lib/photos/ownerPhotos", () => ({ listOwnerPhotos: async () => state.ownerPhotos }));
vi.mock("@/lib/business-dashboard", () => ({ getMyDiscounts: async () => [], getMyServices: async () => [{ id: 1, name: "Houseplants", description: "pothos, fern" }] }));
vi.mock("@/lib/directory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/directory")>()),
  getBusinessPhotos: async () => state.publicPhotos,
}));
// Runs each fetcher once, like the real hook with a signed-in owner.
vi.mock("@/lib/useApiResource", () => ({
  useApiResource: <T,>(fetcher: (token: string) => Promise<T>) => {
    const [result, setResult] = useState<{ data: T | null; loading: boolean }>({ data: null, loading: true });
    useEffect(() => {
      void fetcher("token").then((data) => setResult({ data, loading: false }));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return { ...result, error: null, refetch: () => {}, setData: () => {} };
  },
}));

afterEach(cleanup);

const STORAGE = "https://example.supabase.co/storage/v1/object/public/business-photos/9";

function business(overrides: Partial<Business> & Record<string, unknown> = {}): Business {
  return {
    id: 9,
    name: "Juniper Lane",
    slug: "juniper-lane",
    description: "Plants and pots.",
    address: "12 Example St",
    city: "Reno",
    state: "NV",
    zip: "89501",
    phone: "7755550142",
    email: "hello@example.com",
    status: "approved",
    business_tier: "basic",
    is_featured: false,
    featured_since: null,
    in_carousel: false,
    website_url: null,
    about_owner: null,
    facebook_url: null,
    instagram_url: null,
    yelp_url: null,
    timeline_year_1: null,
    timeline_year_2: null,
    timeline_year_3: null,
    timeline_description_1: null,
    timeline_description_2: null,
    timeline_description_3: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    hours: null,
    location_types: ["storefront"],
    has_approved_photos: false,
    ...overrides,
  } as Business;
}

describe("/dashboard/me, the owner's preview", () => {
  afterEach(() => {
    state.ownerPhotos = [];
    state.publicPhotos = [];
  });

  it("doesn't crash without a phone, and has no Call button then", async () => {
    state.business = business({ phone: null });
    render(<MyListingPreviewPage />);
    expect((await screen.findAllByText("JUNIPER LANE")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Call Now")).toBeNull();
  });

  it("hides Call and Email when the owner hides them, like the public page", async () => {
    state.business = business({ show_phone: false, show_email: false });
    render(<MyListingPreviewPage />);
    await screen.findAllByText("JUNIPER LANE");
    expect(screen.queryByText("Call Now")).toBeNull();
    expect(screen.queryByText("Email")).toBeNull();
  });

  it("calls the shown phone, emails the shown email, and maps the street", async () => {
    state.business = business();
    render(<MyListingPreviewPage />);
    for (const link of await screen.findAllByRole("link", { name: "Call Now" })) expect(link.getAttribute("href")).toBe("tel:+17755550142");
    for (const link of screen.getAllByRole("link", { name: "Email" })) expect(link.getAttribute("href")).toBe("mailto:hello@example.com");
    expect(screen.getAllByText("12 Example St, Reno, NV 89501")[0].getAttribute("href")).toContain("google.com/maps");
  });

  it("hides the street when the owner hides it, like the public page", async () => {
    state.business = business({ hide_address: true, neighborhood: "Midtown" });
    const { container } = render(<MyListingPreviewPage />);
    expect((await screen.findAllByText("Midtown · Reno, NV")).length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("12 Example St");
  });

  it('says "Online" for an online-only business, never "null, null"', async () => {
    state.business = business({ address: null, city: null, state: null, zip: null, location_types: ["online"] });
    const { container } = render(<MyListingPreviewPage />);
    expect((await screen.findAllByText("Online")).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/null|undefined/);
  });

  it("says why it isn't live in words, not a raw status", async () => {
    state.business = business({ status: "pending", listing_submitted_at: "2026-12-01T00:00:00Z" });
    const { container } = render(<MyListingPreviewPage />);
    expect(await screen.findByText(/^Not live yet: in review\./)).toBeTruthy();
    expect(container.textContent).not.toMatch(/status:|pending/);
  });

  it("says when our team asked for changes, and shows their note", async () => {
    state.business = business({
      status: "pending",
      listing_submitted_at: null,
      changes_requested: { note: "Add your hours, please.", requested_at: "2026-12-06T10:00:00Z" },
    });
    const { container } = render(<MyListingPreviewPage />);
    expect(await screen.findByText("Not live yet: changes requested. See the note from our team.")).toBeTruthy();
    expect(screen.getByText("Note from our team: Add your hours, please.")).toBeTruthy();
    expect(container.textContent).not.toMatch(/not submitted/);
  });

  it("leads with the full-size main photo, and shows the gallery and the owner's bio", async () => {
    state.business = business({ has_approved_photos: true, about_owner: "I started this shop in 2019." });
    state.publicPhotos = [
      { id: 1, business_id: 9, photo_url: `${STORAGE}/1.jpg`, photo_type: "listing", timeline_slot: null, display_order: 0, approved: true, created_at: "" },
      { id: 2, business_id: 9, photo_url: `${STORAGE}/2.jpg`, photo_type: "gallery", timeline_slot: null, display_order: 1, approved: true, created_at: "" },
    ];
    state.ownerPhotos = [
      { id: 1, status: "approved", placement: "main", timeline_slot: null, photo_type: "listing", preview_url: `${STORAGE}/1_thumb.jpg`, caption: null, created_at: null },
    ];
    render(<MyListingPreviewPage />);
    const hero = await screen.findByAltText("Photo of Juniper Lane");
    const src = decodeURIComponent(hero.getAttribute("src") ?? "");
    expect(src).toContain(`${STORAGE}/1.jpg`);
    expect(src).not.toContain("_thumb");
    expect(screen.getAllByAltText(/Juniper Lane gallery photo/).length).toBeGreaterThan(0);
    // No portrait yet: the bio still shows.
    expect(screen.getAllByText("I started this shop in 2019.").length).toBeGreaterThan(0);
  });

  it("before it's live, shows the owner's approved photos", async () => {
    state.business = business({ status: "pending", has_approved_photos: false });
    state.ownerPhotos = [
      { id: 3, status: "approved", placement: "main", timeline_slot: null, photo_type: "listing", preview_url: `${STORAGE}/3_thumb.jpg`, full_url: `${STORAGE}/3.jpg`, caption: null, created_at: null },
    ];
    render(<MyListingPreviewPage />);
    const hero = await screen.findByAltText("Photo of Juniper Lane");
    expect(decodeURIComponent(hero.getAttribute("src") ?? "")).toContain(`${STORAGE}/3.jpg`);
  });

  it("shows the offerings, as the public page does", async () => {
    state.business = business();
    render(<MyListingPreviewPage />);
    expect(await screen.findByText("Houseplants")).toBeTruthy();
  });
});
