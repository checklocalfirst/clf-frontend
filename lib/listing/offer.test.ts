import { expect, it } from "vitest";
import { amountLabel, offerInput, offerProblem, readAmount } from "./offer";

it("reads the amount from an offer's own words", () => {
  expect(readAmount("$5 off your first visit")).toEqual({ discount_type: "fixed", value: 5 });
  expect(readAmount("15% off one item")).toEqual({ discount_type: "percent", value: 15 });
  expect(readAmount("10 percent off orders over $50")).toEqual({ discount_type: "percent", value: 10 });
  expect(readAmount("Free gift wrap with any purchase")).toBeNull();
  expect(readAmount("Free cookie with a purchase over $25")).toBeNull();
  expect(readAmount("Save $10 when you spend $50")).toEqual({ discount_type: "fixed", value: 10 });
  expect(readAmount("Buy 2, get 1 free")).toBeNull();
});

it("saves an offer with no set amount without asking for one", () => {
  expect(offerInput(" Free cookie ")).toEqual({ description: "Free cookie", discount_type: "fixed", value: 0 });
  expect(offerProblem("Free cookie")).toBeNull();
  expect(amountLabel({ discount_type: "fixed", value: 0 })).toBeNull();
  expect(amountLabel({ discount_type: "percent", value: 10 })).toBe("10% off");
});

it("catches an amount that can't be right", () => {
  expect(offerProblem("150% off")).toBe("Enter a percent from 1 to 100.");
  expect(offerProblem("$0 off")).toBe("Enter an amount greater than 0.");
});
