// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { publicDetails, type PublicListing } from "@/lib/listing/public";
import ListingIntro from "./ListingIntro";

// Favorites need a signed-in session; not what these tests are about.
vi.mock("@/components/FavoriteButton", () => ({ default: () => null }));

afterEach(cleanup);

const base: PublicListing = {
  id: 1,
  name: "Example Goods Co.",
  slug: "example-goods",
  description: null,
  address: "123 Example St",
  city: "Reno",
  state: "NV",
  zip: "89501",
  neighborhood: "Midtown",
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
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  hours: {
    monday: { open: "09:00", close: "17:00", closed: false },
  } as PublicListing["hours"],
};

function renderIntro(listing: PublicListing) {
  const details = publicDetails(listing);
  const mapsUrl = details.streetAddress ? "https://maps.example/search" : null;
  render(<ListingIntro listing={listing} details={details} mapsUrl={mapsUrl} />);
  return details;
}

describe("logo", () => {
  const logos = () => document.querySelectorAll("[data-listing-logo]");

  it("shows beside the name on phones and desktops, without repeating the name to screen readers", () => {
    const logo = { url: "https://cdn.example/logo.png", width: 400, height: 400, blur_data_url: null };
    render(<ListingIntro listing={base} details={publicDetails(base)} mapsUrl={null} logo={logo} />);
    expect(logos()).toHaveLength(2);
    for (const img of document.querySelectorAll("[data-listing-logo] img")) expect(img.getAttribute("alt")).toBe("");
  });

  it("leaves no gap when there isn't one", () => {
    renderIntro(base);
    expect(logos()).toHaveLength(0);
  });
});

describe("public listing details", () => {
  it("shows phone, hours and the street address when the owner shows them", () => {
    renderIntro(base);
    expect(screen.getAllByRole("link", { name: "Call Now" })[0].getAttribute("href")).toBe("tel:+17755550142");
    expect(screen.getAllByText("123 Example St, Reno, NV 89501").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /hours/i }).length).toBeGreaterThan(0);
  });

  it("shows the email as a mailto link, on phones and desktops, when the owner shows it", () => {
    renderIntro(base);
    const links = screen.getAllByRole("link", { name: "Email" });
    expect(links).toHaveLength(2); // desktop and phone layouts
    for (const link of links) expect(link.getAttribute("href")).toBe("mailto:hello@example.com");
  });

  it("hides the phone, email and hours when show_* is false", () => {
    const details = renderIntro({ ...base, show_phone: false, show_email: false, show_hours: false });
    expect(screen.queryByRole("link", { name: "Call Now" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Email" })).toBeNull();
    expect(screen.queryByRole("button", { name: /hours/i })).toBeNull();
    expect(details).toMatchObject({ phone: null, email: null, hours: null });
  });

  it("shows no address or map for an online-only business", () => {
    const details = renderIntro({ ...base, location_types: ["online"] });
    expect(details.streetAddress).toBeNull();
    expect(screen.queryByText(/123 Example St/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Example St/ })).toBeNull();
    expect(screen.getAllByText("Online · Reno, NV").length).toBeGreaterThan(0);
  });

  it("shows the neighborhood and city when the street address is hidden", () => {
    renderIntro({ ...base, hide_address: true, address: null, zip: null });
    expect(screen.queryByText(/123 Example St/)).toBeNull();
    expect(screen.getAllByText("Midtown · Reno, NV").length).toBeGreaterThan(0);
  });

  it("doesn't break on a listing without a phone", () => {
    renderIntro({ ...base, phone: null });
    expect(screen.queryByRole("link", { name: "Call Now" })).toBeNull();
  });
});
