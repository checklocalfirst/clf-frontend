// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REVALIDATE_COALESCE_MS,
  REVALIDATE_ROUTE,
  listingsChangedBy,
  noteListingChanges,
  readListingRef,
  revalidateListing,
  type ApiWrite,
} from "./revalidation";

function write(method: string, path: string, more: Partial<ApiWrite> = {}): ApiWrite {
  return { method, path, body: undefined, data: undefined, pagePath: "/dashboard", ...more };
}

describe("listingsChangedBy", () => {
  it("names the listing an owner changed", () => {
    expect(listingsChangedBy(write("PUT", "/businesses/sage-and-sparrow"))).toEqual([{ slug: "sage-and-sparrow" }]);
    expect(listingsChangedBy(write("PATCH", "/businesses/sage-and-sparrow"))).toEqual([{ slug: "sage-and-sparrow" }]);
    for (const path of [
      "/businesses/sage-and-sparrow/hours",
      "/businesses/sage-and-sparrow/services/4",
      "/businesses/sage-and-sparrow/categories",
      "/businesses/sage-and-sparrow/photos/9",
      "/businesses/sage-and-sparrow/discounts",
      "/businesses/sage-and-sparrow/text-edits/3/withdraw",
    ]) {
      expect(listingsChangedBy(write("POST", path))).toEqual([{ slug: "sage-and-sparrow" }]);
    }
  });

  it("reads an encoded slug back, and ignores a query string", () => {
    expect(listingsChangedBy(write("PUT", "/businesses/caf%C3%A9-luna/hours?x=1"))).toEqual([{ slug: "café-luna" }]);
  });

  it("leaves out reads, visitor actions, and a listing being deleted", () => {
    expect(listingsChangedBy(write("GET", "/businesses/sage-and-sparrow"))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/businesses/sage-and-sparrow/track"))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/businesses/sage-and-sparrow/discounts/2/redeem"))).toEqual([]);
    expect(listingsChangedBy(write("PATCH", "/businesses/sage-and-sparrow/discounts/2/redemptions/8"))).toEqual([]);
    expect(listingsChangedBy(write("DELETE", "/businesses/sage-and-sparrow"))).toEqual([]);
    expect(listingsChangedBy(write("PUT", "/businesses/me"))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/favorites", { data: { business_id: 3 } }))).toEqual([]);
    expect(listingsChangedBy(write("PUT", "/users/me"))).toEqual([]);
  });

  it("names the business an admin changed by id", () => {
    expect(listingsChangedBy(write("PATCH", "/admin/businesses/12"))).toEqual([{ businessId: 12 }]);
    expect(listingsChangedBy(write("PATCH", "/admin/businesses/12/status"))).toEqual([{ businessId: 12 }]);
    expect(listingsChangedBy(write("POST", "/admin/businesses/12/photos"))).toEqual([{ businessId: 12 }]);
    expect(listingsChangedBy(write("DELETE", "/admin/businesses/12"))).toEqual([]);
  });

  it("takes review decisions' businesses from the request and the answer", () => {
    const body = JSON.stringify({ listings: [{ business_id: 4, decision: "approve" }], photos: [{ id: 70, decision: "approve" }] });
    const data = { results: {}, emails: [{ business_id: 4, sent: true }, { business_id: 9, sent: false }] };
    expect(listingsChangedBy(write("POST", "/admin/reviews", { body, data, pagePath: "/admin/reviews" }))).toEqual([
      { businessId: 4 },
      { businessId: 9 },
    ]);
  });

  it("takes a photo, offer or keyword's business from its answer, else from the admin page it was changed on", () => {
    expect(listingsChangedBy(write("PUT", "/admin/discounts/5", { data: { id: 5, business_id: 21 }, pagePath: "/admin/discounts" }))).toEqual([
      { businessId: 21 },
    ]);
    expect(listingsChangedBy(write("DELETE", "/admin/photos/70", { pagePath: "/admin/businesses/33/photos" }))).toEqual([{ businessId: 33 }]);
    expect(listingsChangedBy(write("DELETE", "/admin/photos/70", { pagePath: "/admin/photos" }))).toEqual([]);
    // Not listing areas: users, categories, outreach emails (whose answers also name businesses).
    expect(listingsChangedBy(write("POST", "/admin/emails/send", { data: { emails: [{ business_id: 4 }] } }))).toEqual([]);
    expect(listingsChangedBy(write("DELETE", "/admin/users/u-1", { pagePath: "/admin/businesses/33" }))).toEqual([]);
  });
});

describe("listingsChangedBy: billing", () => {
  const sync = (slug: unknown) => write("POST", "/billing/business/sync", { body: JSON.stringify({ business_slug: slug }) });

  it("names the listing a Premium upgrade or a recorded payment changed", () => {
    expect(listingsChangedBy(write("POST", "/stripe/business/sage-and-sparrow/upgrade", { body: "{}" }))).toEqual([{ slug: "sage-and-sparrow" }]);
    expect(listingsChangedBy(sync("sage-and-sparrow"))).toEqual([{ slug: "sage-and-sparrow" }]);
  });

  it("leaves out billing steps that don't change the page", () => {
    const body = JSON.stringify({ business_slug: "sage-and-sparrow" });
    expect(listingsChangedBy(write("POST", "/billing/business/upgrade/preview", { body }))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/billing/business/checkout", { body }))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/billing/business/keep", { body }))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/stripe/business/sage-and-sparrow/cancel"))).toEqual([]);
    expect(listingsChangedBy(write("POST", "/stripe/premium-user/checkout", { body }))).toEqual([]);
    expect(listingsChangedBy(sync(undefined))).toEqual([]);
  });
});

describe("readListingRef", () => {
  it("accepts a slug or a positive whole business id", () => {
    expect(readListingRef({ slug: "sage-and-sparrow" })).toEqual({ slug: "sage-and-sparrow" });
    expect(readListingRef({ businessId: 12 })).toEqual({ businessId: 12 });
  });

  it("refuses anything else", () => {
    for (const body of [null, "sage", {}, { slug: "" }, { slug: "../admin" }, { slug: "a b" }, { businessId: "12" }, { businessId: 0 }, { businessId: 1.5 }]) {
      expect(readListingRef(body)).toBeNull();
    }
  });
});

describe("revalidateListing", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.runAllTimers(); // closes every coalescing window, so tests don't share one
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function sentBodies(): unknown[] {
    return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  }

  it("asks the website's server straight away, with the person's token", () => {
    revalidateListing({ slug: "first-shop" }, "token-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(REVALIDATE_ROUTE);
    expect(init?.method).toBe("POST");
    expect(init?.keepalive).toBe(true);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token-1");
    expect(sentBodies()).toEqual([{ slug: "first-shop" }]);
  });

  it("sends repeats within the window once, at its end, with the newest token", () => {
    revalidateListing({ slug: "busy-shop" }, "token-1");
    revalidateListing({ slug: "busy-shop" }, "token-1");
    revalidateListing({ slug: "busy-shop" }, "token-2");
    revalidateListing({ businessId: 7 }, "admin-token");
    expect(sentBodies()).toEqual([{ slug: "busy-shop" }, { businessId: 7 }]);

    vi.advanceTimersByTime(REVALIDATE_COALESCE_MS);
    expect(sentBodies()).toEqual([{ slug: "busy-shop" }, { businessId: 7 }, { slug: "busy-shop" }]);
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get("Authorization")).toBe("Bearer token-2");

    vi.advanceTimersByTime(REVALIDATE_COALESCE_MS);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("only logs when the server refuses or can't be reached", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 403 })).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    revalidateListing({ slug: "refused-shop" }, "token-1");
    revalidateListing({ slug: "offline-shop" }, "token-1");
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
  });
});

describe("noteListingChanges", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("rebuilds what a signed-in write changed", () => {
    noteListingChanges("/businesses/noted-shop/hours", { method: "PUT", body: "{}" }, null, "token-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does nothing without a token, or for a read", () => {
    noteListingChanges("/businesses/quiet-shop/hours", { method: "PUT" }, null, undefined);
    noteListingChanges("/businesses/quiet-shop", {}, null, "token-1");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
