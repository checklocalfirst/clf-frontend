import { describe, expect, it } from "vitest";
import { checkoutSummary, formatMembershipDate, formatPrice } from "./premium";

describe("premium copy helpers", () => {
  it("formats prices without needless cents", () => {
    expect(formatPrice(1000)).toBe("$10");
    expect(formatPrice(750)).toBe("$7.50");
  });

  it("says what is charged today above the pay button", () => {
    expect(checkoutSummary({ mode: "payment", amount_due_cents: 1000, price_cents: 1000 })).toBe("$10/month, billed today.");
    expect(checkoutSummary({ mode: "payment", amount_due_cents: 500, price_cents: 1000 })).toBe("$5 billed today, then $10/month.");
    expect(checkoutSummary({ mode: "setup", amount_due_cents: 0, price_cents: 1000 })).toBe("Nothing to pay today. $10/month once your free period ends.");
    // An older API without the amounts: the list price.
    expect(checkoutSummary({ mode: "payment" })).toBe("$10/month, billed today.");
  });

  it("writes dates in words, in Pacific time like the emails", () => {
    expect(formatMembershipDate("2027-01-07T00:45:00.000Z")).toBe("January 6, 2027");
    expect(formatMembershipDate("2027-01-07T08:00:00.000Z")).toBe("January 7, 2027");
  });
});
