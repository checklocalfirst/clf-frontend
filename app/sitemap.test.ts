import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

const mocks = vi.hoisted(() => ({ getBusinesses: vi.fn() }));
vi.mock("@/lib/directory", () => ({ getBusinesses: mocks.getBusinesses }));

const paths = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname);

describe("sitemap", () => {
  beforeEach(() => {
    mocks.getBusinesses.mockReset();
  });

  it("lists every live business with the date it last changed", async () => {
    mocks.getBusinesses.mockResolvedValue([{ slug: "the-nest", updated_at: "2026-12-21T23:29:56Z" }]);
    const nest = (await sitemap()).find((entry) => entry.url.endsWith("/businesses/the-nest"));
    expect(nest?.lastModified).toBe("2026-12-21T23:29:56Z");
  });

  it("includes both membership pages, even when the API is down", async () => {
    mocks.getBusinesses.mockRejectedValue(new Error("down"));
    expect(await paths()).toEqual(expect.arrayContaining(["/", "/membership/businesses", "/membership/locals"]));
  });
});
