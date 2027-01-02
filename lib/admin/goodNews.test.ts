import { describe, expect, it } from "vitest";
import { gmailLink, goodNews, topThree } from "./goodNews";

describe("topThree", () => {
  it("picks the three with the most views and clicks together", () => {
    const listings = [
      { id: 1, views: 5, clicks: 0 },
      { id: 2, views: 50, clicks: 1 },
      { id: 3, views: 40, clicks: 20 },
      { id: 4, views: 30, clicks: 0 },
    ];
    expect([...topThree(listings)]).toEqual([3, 2, 4]);
  });

  it("leaves out listings nobody has seen", () => {
    expect(topThree([{ id: 1, views: 0, clicks: 0 }]).size).toBe(0);
  });
});

describe("goodNews", () => {
  const shop = { name: "The Nest", views: 1200, clicks: 1 };

  it("tells a top 3 business so, with its real numbers", () => {
    const { dm, subject, email } = goodNews(shop, { top: true, firstName: "Tessa" });
    expect(dm).toContain("Hi Tessa!");
    expect(dm).toContain("one of the top 3 businesses");
    expect(dm).toContain("looked at your listing 1,200 times and clicked to learn more once");
    expect(subject).toContain("top 3");
    expect(email).toContain("/dashboard/analytics");
  });

  it("never says top 3 to anyone else", () => {
    expect(JSON.stringify(goodNews(shop, { top: false }))).not.toContain("top 3");
  });
});

it("fills in a Gmail message", () => {
  const url = new URL(gmailLink("a+b@example.com", "You're in & up", "One\n\nTwo"));
  expect(url.searchParams.get("to")).toBe("a+b@example.com");
  expect(url.searchParams.get("su")).toBe("You're in & up");
  expect(url.searchParams.get("body")).toBe("One\n\nTwo");
});
