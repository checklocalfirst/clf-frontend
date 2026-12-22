import { describe, expect, it } from "vitest";
import {
  addMonths,
  captionStarter,
  captionTips,
  featuredIn,
  instagramHandle,
  isDay,
  mondayOf,
  monthWeeks,
  suggestedSlot,
  todayInReno,
  type SocialBusiness,
  type SocialPost,
} from "./socialPlanner";

const post = (extra: Partial<SocialPost>): SocialPost => ({
  id: 1,
  post_date: "2026-12-22",
  post_time: null,
  kind: "spotlight",
  format: "carousel",
  platforms: ["instagram"],
  title: "Post",
  business: { id: 1, name: "Elm Books", live: true },
  caption: null,
  photos: [],
  media_link: null,
  status: "draft",
  review_note: null,
  posted_url: null,
  grid_order: 1,
  version: 1,
  created_by: null,
  ...extra,
});

const shop: SocialBusiness = {
  id: 1,
  name: "Elm Books ",
  slug: "elm-books",
  city: "Sparks",
  neighborhood: null,
  address_label: null,
  description: "Second-hand books and a reading nook. Story time is on Saturdays!\n\nCome by.",
  about_owner: "Hi, I'm Robin. I opened Elm Books in 2015.",
  instagram_url: "https://www.instagram.com/elmbooks/",
  premium: false,
  last_featured: null,
  photos: [],
};

describe("days", () => {
  it("uses Reno's calendar day", () => {
    expect(todayInReno(new Date("2026-12-23T07:30:00Z"))).toBe("2026-12-22");
  });

  it("starts weeks on Monday and covers the whole month", () => {
    expect(mondayOf("2026-12-27")).toBe("2026-12-21");
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
    expect(monthWeeks("2026-12")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });

  it("knows a real day from a made-up one", () => {
    expect(isDay("2026-12-22")).toBe(true);
    expect(isDay("2026-02-31")).toBe(false);
    expect(isDay("tomorrow")).toBe(false);
  });
});

describe("the week", () => {
  it("counts each business once, and stories not at all", () => {
    const posts = [
      post({}),
      post({ id: 2, format: "reel", post_date: "2026-12-23" }),
      post({ id: 3, format: "story", business: { id: 2, name: "Basin Bikes", live: true } }),
      post({ id: 4, post_date: "2026-12-28", business: { id: 3, name: "Alder Cafe", live: true } }),
      post({ id: 5, business: null }),
    ];
    expect(featuredIn(posts, "2026-12-21")).toEqual([{ id: 1, name: "Elm Books" }]);
  });

  it("suggests the standard post for an open day, but not a past, planned or weekend one", () => {
    expect(suggestedSlot("2026-12-29", [], "2026-12-22")?.kind).toBe("spotlight");
    expect(suggestedSlot("2026-12-22", [post({})], "2026-12-22")).toBeNull();
    expect(suggestedSlot("2026-12-22", [post({ format: "story" })], "2026-12-22")).not.toBeNull();
    expect(suggestedSlot("2026-12-21", [], "2026-12-22")).toBeNull();
    expect(suggestedSlot("2026-12-26", [], "2026-12-22")).toBeNull();
  });
});

describe("captions", () => {
  it("reads the handle from a profile link, not a post link", () => {
    expect(instagramHandle("https://www.instagram.com/c.how.i.c/")).toBe("c.how.i.c");
    expect(instagramHandle("https://www.instagram.com/p/abc/")).toBeNull();
    expect(instagramHandle(null)).toBeNull();
  });

  it("starts from the listing's own words and passes its own checks", () => {
    const caption = captionStarter(shop, "spotlight");
    expect(caption).toBe(
      "Second-hand books and a reading nook. Story time is on Saturdays! Come by.\n\n📍 Sparks\nFind Elm Books on checklocalfirst.com (link in bio)\n\n@elmbooks\n\n#checklocalfirst #checklocalfirstreno #renolocal #sparksnv"
    );
    expect(captionTips(caption, { kind: "spotlight", format: "carousel" }, shop)).toEqual([]);
  });

  it("quotes the owner word for word in a Meet the owner post", () => {
    expect(captionStarter(shop, "meet_owner")).toContain("“Hi, I'm Robin. I opened Elm Books in 2015.”");
  });

  it("points out what the guide asks us to fix", () => {
    const tips = captionTips("Check out this hidden gem!!! Only $20", { kind: "spotlight", format: "carousel" }, shop).join(" ");
    for (const part of ["Open with something specific", "hidden gem", "2 exclamation points", "price", "@elmbooks", "checklocalfirst.com", "0 now"]) expect(tips).toContain(part);
    expect(captionTips("", { kind: "spotlight", format: "carousel" }, shop)).toEqual([]);
  });
});
