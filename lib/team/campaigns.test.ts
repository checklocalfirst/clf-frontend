import { describe, expect, it } from "vitest";
import { campaignWeeks, cardName, currentCampaign, monthSundays, onShelf, openDays, strandOf, type Campaign } from "./campaigns";
import type { SocialPost } from "./socialPlanner";

const post = (extra: Partial<SocialPost>) => ({ id: 1, kind: "info", format: "carousel", title: "Post", business: null, campaign_id: null, evergreen: false, post_date: null, ...extra }) as SocialPost;
const campaign = (id: number, starts_on: string | null, ends_on: string | null) => ({ id, starts_on, ends_on }) as Campaign;

describe("campaign weeks", () => {
  it("run Sunday to Saturday, from the week the campaign starts in", () => {
    expect(campaignWeeks({ starts_on: "2027-01-05", ends_on: "2027-01-17", week_themes: ["One", " "] })).toEqual([
      { sunday: "2027-01-03", theme: "One" },
      { sunday: "2027-01-10", theme: "" },
      { sunday: "2027-01-17", theme: "" },
    ]);
    expect(campaignWeeks({ starts_on: null, ends_on: null, week_themes: [] })).toEqual([]);
  });
  it("cover the whole month", () => {
    expect(monthSundays("2027-01")).toEqual(["2026-12-27", "2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"]);
  });
});

describe("currentCampaign", () => {
  const all = [campaign(1, "2026-12-01", "2026-12-20"), campaign(2, null, null), campaign(3, "2027-02-01", "2027-02-20"), campaign(4, "2027-01-03", "2027-01-29")];
  it("is the one running, else the next to start, never an idea with no dates", () => {
    expect(currentCampaign(all, "2027-01-29")?.id).toBe(4);
    expect(currentCampaign(all, "2027-01-30")?.id).toBe(3);
    expect(currentCampaign(all, "2027-03-01")).toBeNull();
  });
});

describe("the strands", () => {
  const business = { id: 1, name: "Elm Books", live: true };
  it("keep a spotlight a spotlight, even inside a campaign", () => {
    expect(strandOf(post({ business, campaign_id: 3 }))).toBe("spotlight");
    expect(strandOf(post({ evergreen: true, campaign_id: 3 }))).toBe("evergreen");
    expect(strandOf(post({ campaign_id: 3 }))).toBe("campaign");
    expect(strandOf(post({}))).toBe("other");
  });
  it("name a spotlight after its business unless someone named it", () => {
    expect(cardName(post({ business, kind: "spotlight", title: "Elm Books: Business spotlight" }))).toBe("Elm Books");
    expect(cardName(post({ business, kind: "spotlight", title: "Read more" }))).toBe("Read more");
  });
});

it("finds the shelf and the open days, which a story doesn't fill", () => {
  const posts = [post({ id: 1, evergreen: true }), post({ id: 2, evergreen: true, post_date: "2027-01-03" }), post({ id: 3, format: "story", post_date: "2027-01-04" })];
  expect(onShelf(posts).map(({ id }) => id)).toEqual([1]);
  expect(openDays(posts, "2027-01-03", "2027-01-31", 2)).toEqual(["2027-01-04", "2027-01-05"]);
});
