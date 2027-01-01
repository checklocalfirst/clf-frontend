import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/api", () => api);

const NOW = Date.parse("2026-12-22T20:00:00Z");
const post = {
  id: 12,
  caption: null,
  posted_at: "2026-12-22T19:59:30Z",
  photos: [{ url: "https://x.test/a.jpg", alt_text: null }],
  business: { name: "The Nest", slug: "the-nest", city: "Reno", state: "NV", neighborhood: "Midtown", location_types: ["storefront"], categories: [{ id: 1, name: "Clothing", slug: "clothing" }] },
};

async function load(flag: string) {
  vi.stubEnv("NEXT_PUBLIC_LOCAL_FEED", flag);
  vi.resetModules();
  return (await import("./posts")).getFeed(NOW);
}

beforeEach(() => {
  api.apiFetch.mockReset();
});

describe("getFeed", () => {
  it("puts a business's new post ahead of the samples", async () => {
    api.apiFetch.mockResolvedValue({ posts: [post], has_more: true });
    const feed = await load("sample");
    expect(feed.hasMore).toBe(true);
    expect(feed.posts[0]).toMatchObject({ id: "post-12", caption: "", author: { name: "The Nest", href: "/businesses/the-nest" }, photos: [{ alt: "Photo from The Nest" }] });
    expect(feed.posts[0].sample).toBeUndefined();
    expect(feed.posts.slice(1).every((p) => p.sample)).toBe(true);
  });

  it("still shows a page when the API is down", async () => {
    api.apiFetch.mockRejectedValue(new Error("down"));
    expect((await load("sample")).posts.length).toBeGreaterThan(0);
  });

  it("is empty, and asks for nothing, on the live site", async () => {
    expect(await load("")).toEqual({ posts: [], hasMore: false });
    expect(api.apiFetch).not.toHaveBeenCalled();
  });
});
