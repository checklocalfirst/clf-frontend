import { expect, it } from "vitest";
import { readAmount } from "./offer";

it("reads the amount from an offer's own words", () => {
  expect(readAmount("$5 off your first visit")).toEqual({ discount_type: "fixed", value: 5 });
  expect(readAmount("15% off one item")).toEqual({ discount_type: "percent", value: 15 });
  expect(readAmount("10 percent off orders over $50")).toEqual({ discount_type: "percent", value: 10 });
  expect(readAmount("Free gift wrap with any purchase")).toBeNull();
  expect(readAmount("Free cookie with a purchase over $25")).toBeNull();
  expect(readAmount("Save $10 when you spend $50")).toEqual({ discount_type: "fixed", value: 10 });
  expect(readAmount("Buy 2, get 1 free")).toBeNull();
});
