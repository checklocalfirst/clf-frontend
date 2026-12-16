import { describe, expect, it } from "vitest";
import { paymentSummary } from "./PaymentStep";

const pilot = { code: "PILOTBUSINESS", description: "Your first 3 months are free" };

describe("paymentSummary", () => {
  it("with a promo that makes today free, gives the price after it without repeating the promo", () => {
    expect(paymentSummary({ amount_due_cents: 0, discount: { ...pilot, forever: false } }, "basic")).toBe(
      "Nothing is charged today. Basic is $19.99 a month after your promo ends."
    );
    // An older API doesn't say whether it ends.
    expect(paymentSummary({ amount_due_cents: 0, discount: pilot }, "premium")).toBe(
      "Nothing is charged today. Premium is $49.99 a month after your promo ends."
    );
  });

  it("promises no later price for a promo that never ends", () => {
    const comp = { code: "COMP", description: "Free every month", forever: true };
    expect(paymentSummary({ amount_due_cents: 0, discount: comp }, "basic")).toBe("Nothing is charged today.");
  });

  it("gives the monthly price when something is due today, or nothing is due without a promo", () => {
    const spring = { code: "SPRING20", description: "20% off your first month", forever: false };
    expect(paymentSummary({ amount_due_cents: 1599, discount: spring }, "basic")).toBe("Basic is $19.99 a month.");
    expect(paymentSummary({ amount_due_cents: 0, discount: null }, "basic")).toBe("Nothing is charged today. Basic is $19.99 a month.");
  });

  it("waits for go-live: nothing until the listing is live, and the promo starts that day", () => {
    expect(paymentSummary({ amount_due_cents: 0, discount: null, starts_at_go_live: true }, "basic")).toBe(
      "You won't be charged anything until your listing is live. Then Basic is $19.99 a month."
    );
    expect(paymentSummary({ amount_due_cents: 0, discount: pilot, starts_at_go_live: true }, "premium")).toBe(
      "You won't be charged anything until your listing is live. Your promo starts that day, and after it ends, Premium is $49.99 a month."
    );
  });
});
