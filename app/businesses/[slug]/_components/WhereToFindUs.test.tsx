// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Stockist } from "@/lib/listing/stockists";
import FindUsAt from "./FindUsAt";
import { CarriedBrands, WhereToFindUs } from "./WhereToFindUs";

afterEach(cleanup);

const hillcrest: Stockist = {
  name: "The Shoppe at Hillcrest",
  note: null,
  url: null,
  listing: { slug: "the-shoppe-at-hillcrest", name: "The Shoppe at Hillcrest", city: "Reno", category: "Gift Shop", primary_photo: null },
};
const market: Stockist = { name: "Sample Market", note: "Saturdays", url: "https://samplemarket.example", listing: null };
const popups: Stockist = { name: "Local pop-ups", note: null, url: null, listing: null };

describe("Find us at (top of the listing)", () => {
  it("links CLF shops to their listing and other places to their website", () => {
    render(<FindUsAt stockists={[hillcrest, market, popups]} hasStorefront={false} />);
    const box = screen.getByRole("region", { name: "Find us at" });
    expect(within(box).getByRole("link", { name: /The Shoppe at Hillcrest/ }).getAttribute("href")).toBe("/businesses/the-shoppe-at-hillcrest");
    const site = within(box).getByRole("link", { name: /Sample Market/ });
    expect(site.getAttribute("href")).toBe("https://samplemarket.example");
    expect(site.getAttribute("target")).toBe("_blank");
    expect(within(box).getByText("Local pop-ups").closest("a")).toBeNull();
  });

  it("says “Also find us at” for a business with its own storefront", () => {
    render(<FindUsAt stockists={[hillcrest]} hasStorefront />);
    expect(screen.getByRole("heading", { name: "Also find us at" })).toBeTruthy();
  });

  it("shows four places and links to the rest", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...popups, name: `Place ${i + 1}` }));
    render(<FindUsAt stockists={many} hasStorefront={false} />);
    expect(screen.queryByText("Place 5")).toBeNull();
    expect(screen.getByRole("link", { name: /See all 6 places/ }).getAttribute("href")).toBe("#where-to-find-us");
  });

  it("shows nothing without places", () => {
    const { container } = render(<FindUsAt stockists={[]} hasStorefront={false} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("Where to find us (cards)", () => {
  it("has a card per shop people can look up, and lists name-only places underneath", () => {
    render(<WhereToFindUs businessName="Blooming Meraki" stockists={[hillcrest, market, popups]} hasStorefront={false} />);
    const section = screen.getByRole("region", { name: "Where to find us" });
    expect(section.id).toBe("where-to-find-us");
    expect(within(section).getByText("You can find Blooming Meraki at these local shops:")).toBeTruthy();
    const cards = within(section).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("Gift Shop · Reno")).toBeTruthy();
    expect(within(cards[0]).getByRole("link").getAttribute("href")).toBe("/businesses/the-shoppe-at-hillcrest");
    expect(within(cards[1]).getByText("Saturdays")).toBeTruthy();
    expect(within(section).getByText("Also at local pop-ups.")).toBeTruthy();
  });

  it("with only name-only places, says where in one line", () => {
    render(<WhereToFindUs businessName="Blooming Meraki" stockists={[popups, { ...popups, name: "Midtown Art Walk" }]} hasStorefront={false} />);
    expect(screen.getByText("You can find Blooming Meraki at local pop-ups and Midtown Art Walk.")).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("Local brands you'll find here (a shop's listing)", () => {
  it("links each brand to its listing", () => {
    render(<CarriedBrands brands={[{ slug: "blooming-meraki", name: "Blooming Meraki", city: "Reno", category: "Gifts & Specialty", primary_photo: null }]} />);
    const section = screen.getByRole("region", { name: "Local brands you'll find here" });
    expect(within(section).getByRole("link").getAttribute("href")).toBe("/businesses/blooming-meraki");
    expect(section.querySelector("img")).toBeNull();
  });

  it("joins several brands into one line", () => {
    const brand = (name: string) => ({ slug: name.toLowerCase().replace(/ /g, "-"), name, city: null, category: null, primary_photo: null });
    render(<CarriedBrands brands={[brand("Blooming Meraki"), brand("Modest Mix Teas"), brand("Third Brand")]} />);
    expect(screen.getByRole("region").textContent).toBe("Local brands you'll find here: Blooming Meraki, Modest Mix Teas and Third Brand");
  });

  it("shows nothing for a shop that carries no listed brands", () => {
    const { container } = render(<CarriedBrands brands={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
