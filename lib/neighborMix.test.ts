// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { mixNeighbors, readSeenNeighbors, rememberNeighbors } from "./neighborMix";

const shops = Array.from({ length: 12 }, (_, i) => ({ href: `/businesses/shop-${i}` }));
const hrefs = (list: { href: string }[]) => list.map((b) => b.href);

beforeEach(() => window.localStorage.clear());

describe("mixNeighbors", () => {
  it("keeps every business exactly once, in a new order, without touching the original", () => {
    const before = hrefs(shops);
    const mixed = mixNeighbors(shops, [], () => 0);
    expect(hrefs(mixed)).not.toEqual(before);
    expect(hrefs(mixed).sort()).toEqual([...before].sort());
    expect(hrefs(shops)).toEqual(before);
  });

  it("puts businesses seen lately at the back", () => {
    const seen = hrefs(shops.slice(0, 4));
    expect(hrefs(mixNeighbors(shops, seen)).slice(-4).sort()).toEqual([...seen].sort());
  });
});

describe("visit after visit", () => {
  it("opens with different businesses than the visit before", () => {
    let last: string[] = [];
    for (let visit = 0; visit < 20; visit++) {
      const mixed = mixNeighbors(shops, readSeenNeighbors());
      rememberNeighbors(mixed);
      const openers = hrefs(mixed.slice(0, 4));
      expect(openers.filter((href) => last.includes(href))).toEqual([]);
      last = openers;
    }
    expect(readSeenNeighbors()).toHaveLength(6);
  });

  it("copes with damaged storage", () => {
    window.localStorage.setItem("clf_neighbors_seen", "{oops");
    expect(readSeenNeighbors()).toEqual([]);
  });
});
