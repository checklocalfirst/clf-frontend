// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Insights } from "@/lib/insights";
import { readOwnerListing } from "@/lib/listing/types";
import InsightsView from "./InsightsView";

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { user_id: "u1", access_token: "t" } }) }));
afterEach(cleanup);

const quiet: Insights = {
  days: [
    { day: "2026-12-31", views: 0, actions: 0 },
    { day: "2027-01-01", views: 0, actions: 0 },
  ],
  views: 0,
  actions: {},
  before: null,
  sources: {},
  searches: { since: null, shown: 0, opened: 0, top: [] },
  saved_now: 0,
  our_instagram: { stories: 0, posts: 0 },
};
const busy: Insights = {
  ...quiet,
  days: [
    { day: "2026-12-31", views: 20, actions: 1 },
    { day: "2027-01-01", views: 10, actions: 5 },
  ],
  views: 30,
  actions: { website_click: 4, call_click: 2 },
  before: { views: 12, actions: { call_click: 9 } },
  sources: { search: 9, social: 3 },
  searches: { since: "2027-01-01", shown: 6, opened: 2, top: [{ query: "lamps", shown: 5, opened: 2 }] },
};

async function show(insights: Insights) {
  const load = vi.fn(async () => insights);
  render(<InsightsView slug="nest" load={load} />);
  await screen.findByText("Views", { selector: "dt" });
  return load;
}
const part = (name: string) => within(screen.getByRole("region", { name }));
const rows = (name: string) => part(name).getAllByRole("listitem").map(({ textContent }) => textContent);

describe("InsightsView", () => {
  it("says what shoppers did, how they came and what they typed, most first", async () => {
    await show(busy);
    expect(rows("What shoppers did next")).toEqual(["Went to your website4", "Tapped to call you2"]);
    expect(part("What shoppers did next").getByText("About 1 in every 5 views led to a next step.")).toBeTruthy();
    expect(rows("How people found you")).toEqual(["Searching on Check Local First9", "Social media3"]);
    expect(part("What people were searching for").getAllByRole("cell").map(({ textContent }) => textContent)).toEqual(["lamps", "5", "2"]);
  });

  it("compares with the stretch before", async () => {
    await show(busy);
    expect(screen.getByText(/Up from 12 in the 30 days before/)).toBeTruthy();
    expect(screen.getByText("9 in the 30 days before")).toBeTruthy();
    expect(screen.getByText("Counted since Jan 1")).toBeTruthy();
  });

  it("names the busiest day, and the column pointed at", async () => {
    await show(busy);
    const readout = () => document.querySelector("[data-readout]")?.textContent;
    expect(readout()).toBe("Busiest day: Thu, Dec 31, with 20 views");
    const columns = document.querySelectorAll("[aria-hidden] .absolute.inset-0 > div");
    fireEvent.pointerDown(columns[1]);
    expect(readout()).toBe("Fri, Jan 1: 10 views, 5 next steps");
  });

  it("loads the stretch picked", async () => {
    const load = await show(busy);
    fireEvent.click(screen.getByRole("button", { name: "12 months" }));
    expect(await screen.findByText(/Up from 12 in the 12 months before/)).toBeTruthy();
    expect(load).toHaveBeenLastCalledWith("t", 365);
  });

  it("gives our team the tips without the owner's buttons", async () => {
    await show(busy);
    expect(part("Tips to boost your numbers").getByText('People who search "lamps" are picking you')).toBeTruthy();
    expect(part("Tips to boost your numbers").queryByRole("button", { name: "Copy your link" })).toBeNull();
  });

  it("copies the owner's link for them", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<InsightsView slug="nest" load={async () => quiet} listing={readOwnerListing({ slug: "nest" })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Copy your link" }));
    expect(await screen.findByText("Link copied")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/businesses/nest`);
    vi.unstubAllGlobals();
  });

  it("reminds Premium members, and only them, to tag us", async () => {
    const reminder = () => screen.queryByRole("region", { name: "Tag us and we'll share you" });
    for (const business_tier of ["basic", "premium"]) {
      render(<InsightsView slug="nest" load={async () => quiet} listing={readOwnerListing({ slug: "nest", business_tier })} />);
      await screen.findByText("Views", { selector: "dt" });
      expect(reminder() !== null).toBe(business_tier === "premium");
      cleanup();
    }
  });

  it("explains itself on a brand-new listing, comparing with nothing", async () => {
    await show(quiet);
    expect(screen.getByText("Your views will show here as people find you.")).toBeTruthy();
    expect(screen.queryByText(/before/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Your busiest days" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Shared by Check Local First" })).toBeNull();
  });
});
