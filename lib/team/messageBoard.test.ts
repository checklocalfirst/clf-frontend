import { describe, expect, it } from "vitest";
import { privateDetails } from "./messageBoard";

const found = (body: string) => privateDetails({ title: "Update", body });

describe("privateDetails", () => {
  it("spots money, email addresses and phone numbers", () => {
    expect(found("Members pay $50 a month")).toEqual(["a dollar amount"]);
    expect(found("Write to sam@elmbooks.com or (775) 555-0142")).toEqual(["an email address", "a phone number"]);
    expect(found("Call 775-555-0142")).toEqual(["a phone number"]);
  });

  it("leaves ordinary updates alone", () => {
    expect(found("39 listings are live. 2026-12-22: follow @checklocalfirstreno.")).toEqual([]);
  });
});
