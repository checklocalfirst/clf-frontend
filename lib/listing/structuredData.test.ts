import { describe, expect, it } from "vitest";
import type { BusinessHours } from "@/lib/directory";
import { openingHoursSpecification, schemaTelephone } from "./structuredData";

describe("listing structured data", () => {
  it("writes the phone with the country code", () => {
    expect(schemaTelephone("7755550142")).toBe("+1-775-555-0142");
  });

  it("groups days with the same hours and leaves out closed days", () => {
    const hours: BusinessHours = {
      sunday: { closed: true },
      monday: { closed: false, open: "09:00", close: "17:00" },
      tuesday: { closed: false, open: "09:00", close: "17:00" },
      wednesday: { closed: false, open: "09:00", close: "17:00" },
      thursday: { closed: false, open: "09:00", close: "20:00" },
      friday: { closed: false, open: "09:00", close: "17:00" },
      saturday: { closed: false, open: "10:00", close: "16:00" },
    };
    expect(openingHoursSpecification(hours)).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Friday"], opens: "09:00", closes: "17:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Thursday"], opens: "09:00", closes: "20:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Saturday"], opens: "10:00", closes: "16:00" },
    ]);
  });

  it("has nothing to say when hours are hidden, unset or all closed", () => {
    expect(openingHoursSpecification(null)).toBeUndefined();
    const closed = Object.fromEntries(
      ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].map((d) => [d, { closed: true }])
    ) as BusinessHours;
    expect(openingHoursSpecification(closed)).toBeUndefined();
  });
});
