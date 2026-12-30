import { describe, expect, it } from "vitest";
import { asksForHours, EMPTY_QUICK_HOURS, QUICK_HOURS_MESSAGES, quickHoursProblem, setUsualTimes, toggleDay } from "./quickHours";

describe("signup's hours", () => {
  it("are asked unless the business is only online or at markets", () => {
    expect(asksForHours(["storefront", "market"])).toBe(true);
    expect(asksForHours(["appointment"])).toBe(true);
    expect(asksForHours(["market"])).toBe(false);
    expect(asksForHours(["online"])).toBe(false);
  });

  it("apply the usual times to every chosen day, whichever comes first, but not to a day set by hand", () => {
    let value = toggleDay(EMPTY_QUICK_HOURS, "tuesday");
    value = setUsualTimes(value, { open: "10:00" });
    value = setUsualTimes(value, { close: "18:00" });
    value = toggleDay(value, "saturday");
    expect(value.week.tuesday).toEqual({ closed: false, open: "10:00", close: "18:00" });
    value = { ...value, week: { ...value.week, saturday: { closed: false, open: "10:00", close: "16:00" } } };
    value = setUsualTimes(value, { close: "19:00" });
    expect(value.week.tuesday.close).toBe("19:00");
    expect(value.week.saturday.close).toBe("16:00");
    expect(value.week.monday).toEqual({ closed: true });
  });

  it("need days and times, or 'I don't keep set hours'", () => {
    expect(quickHoursProblem(EMPTY_QUICK_HOURS)).toBe(QUICK_HOURS_MESSAGES.days);
    expect(quickHoursProblem({ ...EMPTY_QUICK_HOURS, none: true })).toBeNull();
    const day = toggleDay(EMPTY_QUICK_HOURS, "monday");
    expect(quickHoursProblem(day)).toBe(QUICK_HOURS_MESSAGES.times);
    expect(quickHoursProblem(setUsualTimes(day, { open: "18:00", close: "10:00" }))).toBe("Monday: Open must be earlier than close.");
    expect(quickHoursProblem(setUsualTimes(day, { open: "10:00", close: "18:00" }))).toBeNull();
  });
});
