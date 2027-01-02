import { describe, expect, it } from "vitest";
import {
  addMonths,
  captionStarter,
  captionTips,
  featuredIn,
  hashtagsIn,
  instagramHandle,
  isDay,
  isGoingUp,
  mondayOf,
  monthWeeks,
  photoStarter,
  renoClock,
  suggestedSlot,
  todayInReno,
  toggleHashtag,
  turnsAhead,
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
  instagram_posted_at: null,
  cover_url: null,
  video: null,
  trial_reel: false,
  campaign_id: null,
  evergreen: false,
  auto_post: false,
  publishing: false,
  publish_problem: null,
  publish_note: null,
  facebook_url: null,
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
  features: 0,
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

  it("suggests the standard post for an open day, weekends too, but not a past or planned one", () => {
    expect(suggestedSlot("2026-12-29", [], "2026-12-22")?.kind).toBe("spotlight");
    expect(suggestedSlot("2026-12-22", [post({})], "2026-12-22")).toBeNull();
    expect(suggestedSlot("2026-12-22", [post({ format: "story" })], "2026-12-22")).not.toBeNull();
    expect(suggestedSlot("2026-12-21", [], "2026-12-22")).toBeNull();
    expect(suggestedSlot("2026-12-26", [], "2026-12-22")?.kind).toBe("meet_owner");
  });
});

describe("whose turn it is", () => {
  it("gives open feature days to Premium in order, skipping anyone already planned", () => {
    const due = (id: number, extra: Partial<SocialBusiness> = {}) => ({ ...shop, id, premium: true, ...extra });
    const list = [due(1), due(2, { last_featured: "2026-12-29" }), due(3, { last_featured: "2026-12-01" }), due(4), due(5, { premium: false })];
    const turns = turnsAhead([post({ post_date: "2026-12-29", business: { id: 2, name: "Shop 2", live: true } })], list, "2026-12-23", "2027-01-31");
    // Thursday's reel, Saturday's owner post, Sunday. Wednesday and Friday aren't about a business.
    expect([...turns].map(([day, { id }]) => [day, id])).toEqual([["2026-12-24", 1], ["2026-12-26", 3], ["2026-12-27", 4]]);
  });

  it("starts a post with the listing's photos: the owner's for Meet the owner, none for a reel", () => {
    const photos = ["listing", "timeline", "owner", "gallery"].map((type, i) => ({ id: i + 1, url: `/${i}.webp`, thumb: `/${i}.webp`, type }));
    expect(photoStarter({ ...shop, photos }, "spotlight", "carousel")).toEqual([1, 3, 4]);
    expect(photoStarter({ ...shop, photos }, "meet_owner", "photo")).toEqual([3]);
    expect(photoStarter({ ...shop, photos }, "spotlight", "reel")).toEqual([]);
  });
});

describe("hashtags", () => {
  it("adds to the line at the end, or starts one", () => {
    expect(toggleHashtag("Hello.", "#reno")).toBe("Hello.\n\n#reno");
    expect(toggleHashtag("Hello.\n\n#checklocalfirst", "#reno")).toBe("Hello.\n\n#checklocalfirst #reno");
  });

  it("takes out only that exact hashtag", () => {
    expect(toggleHashtag("Hello.\n\n#reno #renonv #RenoLocal", "#reno")).toBe("Hello.\n\n#renonv #RenoLocal");
    expect(hashtagsIn(toggleHashtag("#renonv #RenoLocal", "#renolocal"))).toEqual(["#renonv"]);
  });

  it("warns past Instagram's limit of 5", () => {
    const tips = captionTips("A shop. #checklocalfirst #a #b #c #d #e #f", { kind: "info", format: "photo" }, null);
    expect(tips).toEqual(["Instagram allows 5 hashtags at most. Take out 2."]);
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

describe("isGoingUp", () => {
  it("is true from its minute in Reno until it's up or has a problem", () => {
    const clock = renoClock(new Date("2026-12-22T17:05:00Z"));
    expect(clock).toBe("2026-12-22 09:05");
    const due = post({ status: "scheduled", auto_post: true, post_date: "2026-12-22", post_time: "09:05" });
    expect(isGoingUp(due, clock)).toBe(true);
    expect(isGoingUp({ ...due, post_time: "09:06" }, clock)).toBe(false);
    expect(isGoingUp({ ...due, auto_post: false }, clock)).toBe(false);
    expect(isGoingUp({ ...due, publish_problem: "no" }, clock)).toBe(false);
  });
});
