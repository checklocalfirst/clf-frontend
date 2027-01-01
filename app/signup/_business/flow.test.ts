import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import type { CheckoutIntent } from "@/lib/billing/business";
import { PASSWORD_MESSAGES } from "@/lib/password";
import {
  checkAccount,
  decideResume,
  EMAIL_HAS_ACCOUNT,
  EMPTY_JOIN_VALUES,
  INITIAL_JOIN,
  joinPosition,
  joinReducer,
  planDraft,
  restorePlanChoice,
  signupPayload,
  takenFrom,
  type JoinEvent,
  type JoinState,
  type JoinValues,
} from "./flow";

const business = { slug: "example-goods", name: "Example Goods Co." };
const intent: CheckoutIntent = {
  client_secret: "seti_test_secret",
  intent_type: "setup",
  amount_due_cents: 0,
  discount: { code: "PILOTBUSINESS", description: "100% off for 3 months" },
  subscription_id: "sub_test",
};

const run = (events: JoinEvent[], from: JoinState = INITIAL_JOIN) => events.reduce(joinReducer, from);

const filled: JoinValues = {
  ...EMPTY_JOIN_VALUES,
  hours: { ...EMPTY_JOIN_VALUES.hours, none: true },
  first_name: " Jordan ",
  last_name: "Lee",
  email: "Jordan@Example.com ",
  phone: "+1 (775) 555-0142",
  password: "correct horse",
  business_name: "Example Goods Co.",
  address: "123 Example St",
  city: "Reno",
  state: "Nevada",
  zip: "89501-1234",
  meets_conditions: true,
};

describe("joinReducer", () => {
  it("walks account → business, and back again", () => {
    expect(INITIAL_JOIN.step).toBe("account");
    expect(run([{ type: "continue" }]).step).toBe("business");
    expect(run([{ type: "continue" }, { type: "back" }]).step).toBe("account");
  });

  it("only leaves the business step once the account exists", () => {
    const atBusiness = run([{ type: "continue" }]);
    expect(joinReducer(atBusiness, { type: "continue" }).step).toBe("business");
    const signedUp = joinReducer(atBusiness, { type: "signedUp", business });
    // The page goes on to building the listing; the plan comes after that.
    expect(signedUp).toMatchObject({ step: "business", business });
  });

  it("can't go back past the plan step: the account and business already exist", () => {
    const atPlan = run([{ type: "resume", step: "plan", business }]);
    expect(joinReducer(atPlan, { type: "back" }).step).toBe("plan");
  });

  it("goes plan → payment → done, and payment → plan to change the plan or code", () => {
    const atPayment = run([{ type: "resume", step: "plan", business }, { type: "checkoutReady", intent }]);
    expect(atPayment).toMatchObject({ step: "payment", intent });
    expect(joinReducer(atPayment, { type: "back" }).step).toBe("plan");
    expect(joinReducer(atPayment, { type: "paid", synced: true })).toMatchObject({ step: "done", syncPending: false });
    expect(joinReducer(atPayment, { type: "paid", synced: false }).syncPending).toBe(true);
  });

  it("ignores a checkout without a business", () => {
    expect(joinReducer(INITIAL_JOIN, { type: "checkoutReady", intent }).step).toBe("account");
  });

  it("sends an email that's taken back to the account step, until the email changes", () => {
    const atBusiness = run([{ type: "continue" }]);
    const email = { field: "email", by: "account", message: EMAIL_HAS_ACCOUNT } as const;
    const taken = joinReducer(atBusiness, { type: "taken", taken: email });
    expect(taken).toMatchObject({ step: "account", taken: email });
    expect(joinReducer(taken, { type: "fieldChanged", field: "phone" }).taken).toEqual(email); // not that field
    expect(joinReducer(taken, { type: "fieldChanged", field: "email" }).taken).toBeNull();
    const phone = { field: "phone", message: "A business with this phone number is already listed." } as const;
    expect(joinReducer(atBusiness, { type: "taken", taken: phone })).toMatchObject({ step: "account", taken: phone });
  });

  it("reads which field a signup error is about", () => {
    const fields = (code: string, field: string) => new ApiError(409, "From the API.", { code, fields: { [field]: "On the field." } });
    expect(takenFrom(fields("EMAIL_TAKEN", "email"))).toEqual({ field: "email", by: "account", message: EMAIL_HAS_ACCOUNT });
    expect(takenFrom(fields("BUSINESS_EMAIL_TAKEN", "email"))).toEqual({ field: "email", by: "listing", message: "On the field." });
    expect(takenFrom(fields("PHONE_TAKEN", "phone"))).toEqual({ field: "phone", message: "On the field." });
    expect(takenFrom(new ApiError(409, "Taken.", { code: "PHONE_TAKEN" }))).toEqual({ field: "phone", message: "Taken." });
    expect(takenFrom(new ApiError(500, "Boom."))).toBeNull();
  });

  it("restores a saved plan and promo only for the business they were chosen for", () => {
    const saved = planDraft("nest", { plan: "premium", coupon: "PILOTBUSINESS" });
    expect(restorePlanChoice(saved, "nest")).toEqual({ plan: "premium", coupon: "PILOTBUSINESS" });
    expect(restorePlanChoice(saved, "other-business")).toBeNull();
    expect(restorePlanChoice({ ...saved, plan: "gold" }, "nest")).toBeNull(); // never a promo without its plan
    expect(restorePlanChoice({ business_slug: "nest", plan: "basic" }, "nest")).toEqual({ plan: "basic", coupon: "" });
    expect(restorePlanChoice(null, "nest")).toBeNull();
  });

  it("carries on from the account step when this tab has a draft", () => {
    expect(joinReducer(INITIAL_JOIN, { type: "draftRestored" })).toMatchObject({ step: "account", retypePassword: true });
    const atPlan = run([{ type: "resume", step: "plan", business }]);
    expect(joinReducer(atPlan, { type: "draftRestored" }).step).toBe("plan");
  });

  it("shares one count with the listing's steps, and only numbers the plan once the listing is built", () => {
    expect(joinPosition("account", null)).toEqual({ index: 1, total: 8 });
    expect(joinPosition("business", null)).toEqual({ index: 2, total: 8 });
    expect(joinPosition("plan", { ...business, ready: true })).toEqual({ index: 7, total: 8 });
    expect(joinPosition("payment", { ...business, ready: true })).toEqual({ index: 7, total: 8 });
    expect(joinPosition("plan", business)).toBeNull();
  });
});

describe("decideResume", () => {
  const awaiting = { ...business, billing_status: "awaiting_payment" as const };

  it("starts fresh when signed out", () => {
    expect(decideResume({ accountType: null, business: null, redirectStatus: null })).toEqual({ kind: "stay" });
  });

  it("resumes an unpaid owner at the plan step", () => {
    expect(decideResume({ accountType: "business", business: awaiting, redirectStatus: null })).toEqual({
      kind: "step",
      step: "plan",
      business,
    });
  });

  it("sends an owner whose listing isn't built yet to its next part, not to the plan", () => {
    const building = { ...awaiting, buildFirst: "/dashboard/listing/about" };
    expect(decideResume({ accountType: "business", business: building, redirectStatus: null })).toEqual({
      kind: "leave",
      href: "/dashboard/listing/about",
    });
    // Back from Stripe: they were already paying.
    expect(decideResume({ accountType: "business", business: building, redirectStatus: "failed" })).toMatchObject({ step: "plan" });
  });

  it("finishes up after Stripe sends the owner back with a successful payment", () => {
    expect(decideResume({ accountType: "business", business: awaiting, redirectStatus: "succeeded" })).toMatchObject({
      kind: "step",
      step: "done",
    });
    expect(decideResume({ accountType: "business", business: awaiting, redirectStatus: "failed" })).toMatchObject({
      step: "plan",
    });
  });

  it("sends paid owners, and owners without a business, to their dashboard", () => {
    const active = { ...business, billing_status: "active" as const };
    expect(decideResume({ accountType: "business", business: active, redirectStatus: null })).toEqual({ kind: "leave", href: "/dashboard" });
    expect(decideResume({ accountType: "business", business: null, redirectStatus: null })).toEqual({ kind: "leave", href: "/dashboard" });
  });

  it("asks admins and shoppers to sign out first, since each business gets its own login", () => {
    expect(decideResume({ accountType: "admin", business: null, redirectStatus: null })).toEqual({ kind: "signOutFirst", home: "/admin" });
    expect(decideResume({ accountType: "user", business: null, redirectStatus: null })).toEqual({ kind: "signOutFirst", home: "/account" });
  });
});

describe("account and signup checks", () => {
  it("names every missing account field", () => {
    expect(Object.keys(checkAccount(EMPTY_JOIN_VALUES)).sort()).toEqual(
      ["email", "first_name", "last_name", "password", "phone"].sort()
    );
    expect(checkAccount(filled)).toEqual({});
    // The API's wording (lib/password.ts), blank or short.
    expect(checkAccount({ ...filled, password: "short" }).password).toBe(PASSWORD_MESSAGES.tooShort);
    expect(checkAccount({ ...filled, password: "" }).password).toBe("Use at least 8 characters for your password.");
    expect(checkAccount({ ...filled, phone: "555-0142" })).toHaveProperty("phone");
  });

  it("cleans the signup body the way the API stores it", () => {
    const result = signupPayload(filled);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body).toMatchObject({
      first_name: "Jordan",
      email: "jordan@example.com",
      phone: "7755550142",
      state: "NV",
      zip: "89501",
      location_types: ["storefront"],
    });
  });

  it("sends no address at all for an online-only business", () => {
    const result = signupPayload({ ...filled, location_types: ["online"] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body.address).toBeUndefined();
    expect(result.body.city).toBeUndefined();
    expect(result.body.zip).toBeUndefined();
  });

  it("sends no street or ZIP typed before the business stopped being a storefront", () => {
    const result = signupPayload({ ...filled, location_types: ["market"], markets: { ...EMPTY_JOIN_VALUES.markets, picked: ["Riverside Farmers Market"] } });
    expect(result.ok && result.body).toMatchObject({ city: "Reno", state: "NV", address: undefined, zip: undefined });
  });

  it("asks for a street address for a storefront", () => {
    const result = signupPayload({ ...filled, address: "" });
    expect(result).toMatchObject({ ok: false, fields: { address: expect.any(String) } });
  });
});
