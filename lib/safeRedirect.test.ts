import { describe, expect, it } from "vitest";
import { loginHref, safeNextPath } from "./safeRedirect";

describe("safeNextPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/businesses/the-nest?tab=photos#hours", "/businesses/the-nest?tab=photos#hours"],
    ["/account/membership", "/account/membership"],
    ["/admin/reviews?type=photos", "/admin/reviews?type=photos"],
    // Dot segments are tidied up, and the result is still on this site.
    ["/dashboard/../account", "/account"],
    ["/./dashboard", "/dashboard"],
    ["/..", "/"],
    // Encoded slashes stay encoded: the browser reads them as part of one path segment.
    ["/%2F%2Fevil.example", "/%2F%2Fevil.example"],
  ])("allows the same-site path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    " /dashboard",
    "//evil.example",
    "//evil.example/dashboard",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/dashboard\\..\\..\\evil.example",
    "https://evil.example",
    "http:evil.example",
    "javascript:alert(1)",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    // These look like one leading slash, but the URL parser collapses the dot segments
    // and they come out as "//evil.example", which the router treats as another site.
    "/.//evil.example",
    "/..//evil.example",
    "/%2e%2e//evil.example",
    "/%2E%2E//evil.example",
    "/%2e//evil.example",
    "/.%2e//evil.example",
    "/a/..//evil.example",
    "/a/b/../..//evil.example",
    "/././/evil.example/dashboard?x=1#y",
    "/..//evil.example@clf.invalid",
  ])("rejects %j", (input) => {
    expect(safeNextPath(input)).toBeNull();
  });

  it("only ever returns a path that resolves to this site", () => {
    const tricky = ["/.//a", "/..//a", "/%2e%2e//a", "/x/../../..//a", "/;/..//a", "/%2e%2e%2f/a"];
    for (const input of tricky) {
      const path = safeNextPath(input);
      if (path === null) continue;
      expect(path.startsWith("//")).toBe(false);
      expect(new URL(path, "https://site.example").origin).toBe("https://site.example");
    }
  });
});

describe("loginHref", () => {
  it("keeps where the person was going", () => {
    expect(loginHref({ next: "/admin/reviews?type=photos" })).toBe("/login?next=%2Fadmin%2Freviews%3Ftype%3Dphotos");
  });

  it("says the session expired", () => {
    expect(loginHref({ next: "/dashboard", expired: true })).toBe("/login?expired=1&next=%2Fdashboard");
  });

  it("drops a next that isn't a path on this site", () => {
    expect(loginHref({ next: "/.//evil.example", expired: true })).toBe("/login?expired=1");
    expect(loginHref()).toBe("/login");
  });

  it("round-trips through the login page's own check", () => {
    const href = loginHref({ next: "/businesses/the-nest?tab=photos#hours" });
    const next = new URL(href, "https://site.example").searchParams.get("next");
    expect(safeNextPath(next)).toBe("/businesses/the-nest?tab=photos#hours");
  });
});
