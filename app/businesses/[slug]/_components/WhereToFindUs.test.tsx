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
  it("puts CLF shops first as links, and names other places without sending anyone to their website", () => {
    render(<FindUsAt stockists={[market, hillcrest, popups]} hasStorefront={false} />);
    const box = screen.getByRole("region", { name: "Find us at" });
    const links = within(box).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/businesses/the-shoppe-at-hillcrest");
    expect(within(box).getByText("Sample Market").closest("a")).toBeNull();
    expect(within(box).getByText("Local pop-ups").closest("a")).toBeNull();
    expect(within(box).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["The Shoppe at Hillcrest →", "Sample MarketSaturdays", "Local pop-ups"]);
  });

  it("shows CLF shops among the first four, even when listed last", () => {
    const many = [...Array.from({ length: 5 }, (_, i) => ({ ...popups, name: `Place ${i + 1}` })), hillcrest];
    render(<FindUsAt stockists={many} hasStorefront={false} />);
    expect(screen.getByRole("link", { name: /The Shoppe at Hillcrest/ })).toBeTruthy();
    expect(screen.queryByText("Place 4")).toBeNull();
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

describe("Where to find us (one line of links)", () => {
  it("one line, CLF shops first as links, other places last as plain names", () => {
    render(<WhereToFindUs businessName="Blooming Meraki" stockists={[market, hillcrest, popups]} hasStorefront={false} />);
    const section = screen.getByRole("region", { name: "Where to find us" });
    expect(section.id).toBe("where-to-find-us");
    expect(section.textContent).toBe("Where to find us: The Shoppe at Hillcrest, Sample Market (Saturdays) and Local pop-ups");
    expect(within(section).getByRole("link", { name: "The Shoppe at Hillcrest" }).getAttribute("href")).toBe("/businesses/the-shoppe-at-hillcrest");
    expect(within(section).getAllByRole("link")).toHaveLength(1);
    expect(section.querySelector("img")).toBeNull();
    expect(within(section).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("says Also find us at when the business has its own address", () => {
    render(<WhereToFindUs stockists={[hillcrest]} hasStorefront />);
    expect(screen.getByRole("region", { name: "Also find us at" }).textContent).toBe("Also find us at: The Shoppe at Hillcrest");
  });

  it("shows nothing with no places", () => {
    const { container } = render(<WhereToFindUs stockists={[]} hasStorefront={false} />);
    expect(container.innerHTML).toBe("");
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
