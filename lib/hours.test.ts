import { describe, expect, it } from "vitest";
import type { BusinessHours } from "./directory";
import { DAY_KEYS, businessTime, isOpenNow, todayKey } from "./hours";

// Every day 09:00–17:00, except Sunday, which is closed.
const HOURS = Object.fromEntries(
  DAY_KEYS.map((d) => [d, d === "sunday" ? { closed: true } : { closed: false, open: "09:00", close: "17:00" }])
) as BusinessHours;

describe("business hours run on Reno's clock, not the device's", () => {
  it("turns the day over at midnight in Reno (winter, UTC-8)", () => {
    // Sunday 23:59 in Reno is already Monday 07:59 UTC.
    expect(todayKey(new Date("2026-12-07T07:59:00Z"))).toBe("sunday");
    expect(todayKey(new Date("2026-12-07T08:00:00Z"))).toBe("monday");
    expect(businessTime(new Date("2026-12-07T08:00:00Z"))).toEqual({ day: "monday", minutes: 0 });
  });

  it("turns the day over at midnight in Reno (summer, UTC-7)", () => {
    expect(todayKey(new Date("2026-07-01T06:59:00Z"))).toBe("tuesday");
    expect(todayKey(new Date("2026-07-01T07:00:00Z"))).toBe("wednesday");
  });

  it("follows the clocks across both daylight-saving changes", () => {
    // Sunday 8 March 2026: 01:59 PST, then 03:00 PDT a minute later.
    expect(businessTime(new Date("2026-03-08T09:59:00Z")).minutes).toBe(1 * 60 + 59);
    expect(businessTime(new Date("2026-03-08T10:00:00Z")).minutes).toBe(3 * 60);
    // Sunday 1 November 2026: 01:59 PDT, then 01:00 PST again.
    expect(businessTime(new Date("2026-11-01T08:59:00Z")).minutes).toBe(1 * 60 + 59);
    expect(businessTime(new Date("2026-11-01T09:00:00Z")).minutes).toBe(1 * 60);
  });

  it("opens and closes on local time either side of the DST change", () => {
    // Monday 9 March 2026, 09:00 PDT = 16:00 UTC (it would be 08:00 on standard time).
    expect(isOpenNow(HOURS, new Date("2026-03-09T16:00:00Z"))).toBe(true);
    expect(isOpenNow(HOURS, new Date("2026-03-09T15:59:00Z"))).toBe(false);
    // Monday 2 March 2026, still standard time: 09:00 PST = 17:00 UTC.
    expect(isOpenNow(HOURS, new Date("2026-03-02T16:30:00Z"))).toBe(false);
    expect(isOpenNow(HOURS, new Date("2026-03-02T17:00:00Z"))).toBe(true);
    // Closing time is exclusive: 17:00 PDT = 00:00 UTC the next day.
    expect(isOpenNow(HOURS, new Date("2026-03-09T23:59:00Z"))).toBe(true);
    expect(isOpenNow(HOURS, new Date("2026-03-10T00:00:00Z"))).toBe(false);
  });

  it("uses the Reno day's hours late in the evening, when UTC is already tomorrow", () => {
    const lateMonday = { ...HOURS, monday: { closed: false, open: "18:00", close: "23:30" } };
    // Monday 22:00 PST is Tuesday 06:00 UTC.
    expect(isOpenNow(lateMonday, new Date("2026-12-08T06:00:00Z"))).toBe(true);
  });

  it("says closed on a closed day and nothing when no hours are set", () => {
    expect(isOpenNow(HOURS, new Date("2026-12-06T20:00:00Z"))).toBe(false); // Sunday noon
    expect(isOpenNow(null)).toBeNull();
  });
});
