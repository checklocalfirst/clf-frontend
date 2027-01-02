import { describe, expect, it } from "vitest";
import { niceCeil, toBars, viewsByWeekday, type InsightDay } from "./insights";

/** `count` days ending Fri Jan 1 2027, one view and two actions each. */
const days = (count: number): InsightDay[] =>
  Array.from({ length: count }, (_, i) => ({
    day: new Date(Date.UTC(2027, 0, 1) - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10),
    views: 1,
    actions: 2,
  }));

describe("toBars", () => {
  it("has a column a day for a month", () => {
    const bars = toBars(days(30));
    expect(bars).toHaveLength(30);
    expect(bars[29]).toEqual({ label: "Jan 1", title: "Fri, Jan 1", views: 1, actions: 2 });
  });

  it("has a column a week for three months, losing nothing", () => {
    const bars = toBars(days(91));
    expect(bars).toHaveLength(13);
    expect(bars[12]).toEqual({ label: "Dec 26", title: "Dec 26 to Jan 1", views: 7, actions: 14 });
  });

  it("has a column a month for a year, losing nothing", () => {
    const bars = toBars(days(365));
    expect(bars[11]).toMatchObject({ label: "Dec", title: "December 2026", views: 31 });
    expect(bars.reduce((sum, { views }) => sum + views, 0)).toBe(365);
  });
});

describe("viewsByWeekday", () => {
  it("counts whole weeks, so every day had the same chances", () => {
    const rows = viewsByWeekday(days(30));
    expect(rows?.[0]).toEqual({ day: "Monday", views: 4 });
    expect(rows?.every(({ views }) => views === 4)).toBe(true);
  });

  it("says nothing from a week, or from a handful of views", () => {
    expect(viewsByWeekday(days(7))).toBeNull();
    expect(viewsByWeekday(days(30).map((day, i) => ({ ...day, views: i < 5 ? 1 : 0 })))).toBeNull();
  });
});

it("rounds the top of the chart up to a number that splits in half", () => {
  expect([0, 3, 5, 9, 13, 73].map(niceCeil)).toEqual([4, 4, 6, 10, 20, 80]);
});
