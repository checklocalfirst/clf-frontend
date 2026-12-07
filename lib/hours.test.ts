import { describe, expect, it } from "vitest";
import { BLANK_HOURS, DAY_KEYS, DEFAULT_HOURS, hoursProblemFields, validateHours } from "./hours";

describe("BLANK_HOURS", () => {
  it("makes up no times", () => {
    for (const day of DAY_KEYS) expect(BLANK_HOURS[day]).toEqual({ closed: false, open: "", close: "" });
  });

  it("can't be saved until each day has times or is Closed", () => {
    const problems = validateHours(BLANK_HOURS);
    expect(Object.keys(problems)).toEqual(DAY_KEYS);
    expect(problems.monday).toBe("Set both an open and a close time.");

    const filled = { ...BLANK_HOURS };
    for (const day of DAY_KEYS) filled[day] = { closed: true };
    filled.monday = { closed: false, open: "10:00", close: "16:00" };
    expect(validateHours(filled)).toEqual({});
  });

  it("is a different week from the wizard's 9 to 5 starting point", () => {
    expect(DEFAULT_HOURS.monday).toEqual({ closed: false, open: "09:00", close: "17:00" });
  });
});

describe("hoursProblemFields", () => {
  it("names the day, for the form's error summary", () => {
    expect(hoursProblemFields({ monday: "Open must be earlier than close." })).toEqual({
      monday: "Monday: Open must be earlier than close.",
    });
  });
});
