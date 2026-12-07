import { describe, expect, it } from "vitest";
import { withoutQueryOrHash } from "./speedInsights";

describe("withoutQueryOrHash", () => {
  it("drops a #fragment that carries tokens", () => {
    const event = {
      type: "vital" as const,
      url: "https://www.checklocalfirst.com/reset-password#access_token=abc&refresh_token=def&type=recovery",
      route: "/reset-password",
    };
    expect(withoutQueryOrHash(event)).toEqual({
      type: "vital",
      url: "https://www.checklocalfirst.com/reset-password",
      route: "/reset-password",
    });
  });

  it("drops the query string and anything after it", () => {
    expect(withoutQueryOrHash({ url: "https://www.checklocalfirst.com/search?q=coffee#top" }).url).toBe(
      "https://www.checklocalfirst.com/search",
    );
  });

  it("returns the same event when there is nothing to drop", () => {
    const event = { url: "https://www.checklocalfirst.com/businesses/studio-li" };
    expect(withoutQueryOrHash(event)).toBe(event);
  });
});
