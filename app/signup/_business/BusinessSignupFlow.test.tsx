// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { Session } from "@/lib/session";
import { savePlanIntent } from "@/lib/billing/planIntent";
import BusinessSignupFlow from "./BusinessSignupFlow";

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let currentUser: Session | null = null;
const OWNER: Session = { user_id: "u1", email: "jordan@example.com", accountType: "business", access_token: "t" };
const ADMIN: Session = { user_id: "a1", email: "admin@example.com", accountType: "admin", access_token: "a" };
const logout = vi.fn(async () => {
  currentUser = null;
});
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: currentUser, loading: false, login: vi.fn(), logout }),
  accountHomeFor: () => "/dashboard",
}));

const signupBusiness = vi.fn();
const startBusinessCheckout = vi.fn();
vi.mock("@/lib/billing/business", () => ({
  signupBusiness: (...args: unknown[]) => signupBusiness(...args),
  startBusinessCheckout: (...args: unknown[]) => startBusinessCheckout(...args),
  confirmBusinessPaid: vi.fn(async () => true),
}));

const getMyBusiness = vi.fn();
const updateMyBusinessHours = vi.fn(async (...args: unknown[]) => args);
vi.mock("@/lib/business-dashboard", () => ({
  getMyBusiness: (...args: unknown[]) => getMyBusiness(...args),
  updateMyBusinessHours: (...args: unknown[]) => updateMyBusinessHours(...args),
}));
const saveMyStockists = vi.fn(async (...args: unknown[]) => args);
vi.mock("@/lib/dashboard-stockists", () => ({ saveMyStockists: (...args: unknown[]) => saveMyStockists(...args) }));
const updateListing = vi.fn(async (...args: unknown[]) => args);
vi.mock("@/lib/listing/owner", () => ({ updateListing: (...args: unknown[]) => updateListing(...args) }));

// The card form needs Stripe.js; these tests stop before it.
vi.mock("@/lib/botCheck", () => ({ prepareBotCheck: vi.fn(), withBotCheck: vi.fn(async (body: object) => body), TRAP_FIELD: "clf_leave_blank" }));
vi.mock("@/components/StripeCheckout", () => ({ default: () => null }));

beforeEach(() => {
  currentUser = null;
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

/** Waits for the first screen (the flow checks the session first). */
const atStart = () => screen.findByRole("heading", { name: "Create your account" });

async function fillAccountAndBusiness() {
  await atStart();
  type("First name", "Jordan");
  type("Last name", "Lee");
  type("Email", "jordan@example.com");
  type("Mobile phone", "(775) 555-0142");
  type("Create a password", "correct horse");
  press("Continue");
  await screen.findByRole("heading", { name: "Tell us about your business" });
  type("Business name", "Example Goods Co.");
  type("Street address", "123 Example St");
  type("City", "Reno");
  type("State", "NV");
  type("ZIP", "89501");
  type("Open", "10:00");
  type("Close", "18:00");
  press("Tuesday");
  press("Saturday");
  fireEvent.click(confirmation());
}

const confirmation = () => screen.getByRole("checkbox", { name: /my business meets all four conditions/ }) as HTMLInputElement;

describe("business signup", () => {
  it("starts at the start when signed out", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByText("Step 1 of 8")).toBeTruthy();
  });

  it("keeps ?next= on the shopper choice and on Log in", async () => {
    render(<BusinessSignupFlow redirectStatus={null} next="/businesses/peavine-plant-co" />);
    await atStart();
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login?next=%2Fbusinesses%2Fpeavine-plant-co");
    expect(screen.getByRole("link", { name: "Make a free shopper account" }).getAttribute("href")).toBe("/signup?next=%2Fbusinesses%2Fpeavine-plant-co");
  });

  it("without ?next=, they are plain links", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await atStart();
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
    expect(screen.getByRole("link", { name: "Make a free shopper account" }).getAttribute("href")).toBe("/signup");
  });

  it("stops at the account step with a message for each missing field", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await atStart();
    press("Continue");
    expect(await screen.findByText("Enter your first name.", { selector: "a, li, p, span" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
  });

  it('on EMAIL_TAKEN goes back to the account step with "Log in instead" and "reset your password"', async () => {
    signupBusiness.mockRejectedValue(new ApiError(409, "An account with this email already exists.", { code: "EMAIL_TAKEN" }));
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Continue");

    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByText("There's already an account with this email.")).toBeTruthy();
    const login = screen.getByRole("link", { name: "Log in instead" });
    const reset = screen.getByRole("link", { name: "reset your password" });
    expect(login.getAttribute("href")).toBe("/login?next=%2Fsignup%3Ftype%3Dbusiness");
    expect(reset.getAttribute("href")).toBe("/forgot-password");
    // Never put an email address in a URL.
    expect(login.getAttribute("href")).not.toContain("example.com");
    expect(reset.getAttribute("href")).not.toContain("example.com");
    // What they typed is still there, and the email field is marked.
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("jordan@example.com");
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");

    // Changing the email clears the message.
    type("Email", "jordan@example.org");
    expect(screen.queryByText("There's already an account with this email.")).toBeNull();
  });

  it("needs the conditions confirmed, and tells the API which version", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    fireEvent.click(confirmation());
    press("Continue");
    expect((await screen.findAllByText(/check this box to keep going/)).length).toBeGreaterThan(0);
    expect(signupBusiness).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /Who Belongs on Check Local First/ }).getAttribute("href")).toBe("/who-belongs");

    fireEvent.click(confirmation());
    signupBusiness.mockRejectedValueOnce(new ApiError(500, "Try again."));
    press("Continue");
    await waitFor(() => expect(signupBusiness).toHaveBeenCalledTimes(1));
    expect(signupBusiness.mock.calls[0][0]).toMatchObject({ conditions_version: "2026-12-31" });
  });

  it("on BUSINESS_EMAIL_TAKEN goes back to the account step with the message on the email field", async () => {
    const message = "Another business listing already uses this email. Use a different email, or contact us if that listing is yours.";
    signupBusiness.mockRejectedValue(new ApiError(409, message, { code: "BUSINESS_EMAIL_TAKEN", fields: { email: message } }));
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Continue");

    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(email.getAttribute("aria-describedby")!.split(" ")[0])?.textContent).toContain(message);
    // Not "log in or reset": there's no login with this email.
    expect(screen.queryByText("There's already an account with this email.")).toBeNull();
    expect(screen.queryByRole("link", { name: "reset your password" })).toBeNull();

    type("Email", "jordan@example.org");
    expect(screen.queryByText(message)).toBeNull();
  });

  it("on PHONE_TAKEN goes back to the account step and marks the phone field, not the business step", async () => {
    const message = "A business with this phone number is already listed. Use a different number, or log in to the account that has it.";
    signupBusiness.mockRejectedValue(new ApiError(409, message, { code: "PHONE_TAKEN", fields: { phone: message } }));
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Continue");

    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    const phone = screen.getByLabelText("Mobile phone");
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getAllByText(message)).toHaveLength(1); // once, on the field
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBeNull();

    type("Mobile phone", "(775) 555-0199");
    expect(screen.queryByText(message)).toBeNull();
  });

  it("on a stolen password goes back to the account step and marks the password field", async () => {
    const message = "This password is on a public list of stolen passwords. Choose a different one.";
    signupBusiness.mockRejectedValue(ApiError.validation({ password: message }));
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Continue");

    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByLabelText("Create a password").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(message)).toBeTruthy();
    type("Create a password", "juniper lane lamp 42");
    expect(screen.queryByText(message)).toBeNull();
  });

  it("after a reload on the business step, asks for the password again and says why", async () => {
    window.sessionStorage.setItem(
      "clf_draft:join-business",
      JSON.stringify({ first_name: "Jordan", email: "jordan@example.com", business_name: "Example Goods Co." })
    );
    render(<BusinessSignupFlow redirectStatus={null} />);
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeTruthy();
    const note = "We kept your details, but never your password. Please enter it again below.";
    expect(screen.getByText(note)).toBeTruthy();
    type("Create a password", "correct horse");
    expect(screen.queryByText(note)).toBeNull();
  });

  it("lists the business step's problems in the order of its fields", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    type("Business name", "");
    type("City", "");
    press("Continue");
    const items = await screen.findAllByRole("listitem");
    const text = items.map((item) => item.textContent ?? "");
    expect(text.findIndex((t) => t.includes("business name"))).toBeLessThan(text.findIndex((t) => t.includes("City")));
  });

  it("clears the location type error as soon as one is chosen, like the text fields", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Storefront"); // chosen at the start: none now
    press("Continue");
    const problem = /Choose at least one way customers find you/;
    // Under the chips, and in the summary.
    await waitFor(() => expect(screen.getAllByText(problem).length).toBe(2));

    press("Storefront");
    expect(screen.queryByText(problem)).toBeNull();
    expect(signupBusiness).not.toHaveBeenCalled();
  });

  it("sends the cleaned signup body, then goes on to building the listing", async () => {
    signupBusiness.mockResolvedValue({
      access_token: "access",
      refresh_token: "refresh",
      expires_at: 2_000_000_000,
      user: { id: "u1", email: "jordan@example.com", accountType: "business" },
      business: { id: 1, slug: "example-goods", name: "Example Goods Co.", status: "pending", billing_status: "awaiting_payment" },
    });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Continue");

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/listing/links"));
    expect(signupBusiness).toHaveBeenCalledWith({
      first_name: "Jordan",
      last_name: "Lee",
      email: "jordan@example.com",
      phone: "7755550142",
      password: "correct horse",
      business_name: "Example Goods Co.",
      location_types: ["storefront"],
      address: "123 Example St",
      city: "Reno",
      state: "NV",
      zip: "89501",
      conditions_version: "2026-12-31",
    });
    expect(updateMyBusinessHours).toHaveBeenCalledWith("access", "example-goods", expect.objectContaining({
      monday: { closed: true },
      tuesday: { closed: false, open: "10:00", close: "18:00" },
    }));
    expect(updateListing).not.toHaveBeenCalled();
  });

  it("needs hours, unless they don't keep set ones, and doesn't ask market sellers", async () => {
    signupBusiness.mockResolvedValue({
      access_token: "access", refresh_token: "refresh", expires_at: 2_000_000_000,
      user: { id: "u1", email: "jordan@example.com", accountType: "business" },
      business: { id: 1, slug: "example-goods", name: "Example Goods Co.", status: "pending", billing_status: "awaiting_payment" },
    });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Tuesday");
    press("Saturday"); // no days left
    press("Continue");
    await waitFor(() => expect(screen.getAllByText(/Tap the days you're open/).length).toBe(2));
    expect(signupBusiness).not.toHaveBeenCalled();

    press("Markets & pop-ups");
    press("Storefront");
    expect(screen.queryByRole("heading", { name: "When are you open?" })).toBeNull();
    press("Storefront");
    press("Markets & pop-ups");
    fireEvent.click(screen.getByRole("switch", { name: "I don't keep set hours" }));
    press("Continue");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/listing/links"));
    expect(updateListing).toHaveBeenCalledWith("access", "example-goods", { show_hours: false });
    expect(updateMyBusinessHours).not.toHaveBeenCalled();
  });

  it("asks market sellers which markets, and saves them as Find us at places", async () => {
    signupBusiness.mockResolvedValue({
      access_token: "access", refresh_token: "refresh", expires_at: 2_000_000_000,
      user: { id: "u1", email: "jordan@example.com", accountType: "business" },
      business: { id: 1, slug: "example-goods", name: "Example Goods Co.", status: "pending", billing_status: "awaiting_payment" },
    });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await fillAccountAndBusiness();
    press("Markets & pop-ups");
    press("Storefront");
    press("Continue");
    await waitFor(() => expect(screen.getAllByText(/Tap the markets you sell at/).length).toBe(2));
    expect(signupBusiness).not.toHaveBeenCalled();

    press("Riverside Farmers Market");
    expect(screen.getByText(/Sundays, 9 AM to 1 PM/)).toBeTruthy();
    press("Continue");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dashboard/listing/links"));
    expect(saveMyStockists).toHaveBeenCalledWith("access", "example-goods", [expect.objectContaining({ shop_name: "Riverside Farmers Market" })]);
  });

  it("never keeps the password in the draft", async () => {
    render(<BusinessSignupFlow redirectStatus={null} />);
    await atStart();
    type("First name", "Jordan");
    type("Create a password", "correct horse");
    await waitFor(() => expect(window.sessionStorage.getItem("clf_draft:join-business")).toContain("Jordan"));
    expect(window.sessionStorage.getItem("clf_draft:join-business")).not.toContain("correct horse");
  });

  it("resumes an owner who hasn't paid at the plan step", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({ slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment" });
    render(<BusinessSignupFlow redirectStatus={null} />);

    expect(await screen.findByRole("heading", { name: "Choose your plan" })).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("takes an owner who comes back with their listing half built to the next part of it", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({
      slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment", status: "pending",
      completeness: {
        percent: 20, ready_to_submit: false,
        items: [
          { key: "basics", label: "About", hint: "", done: true, required: true, href: "/dashboard/listing/about" },
          { key: "category", label: "Categories", hint: "", done: false, required: true, href: "/dashboard/listing/categories" },
        ],
      },
    });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard/listing/categories"));
    expect(screen.queryByRole("heading", { name: "Choose your plan" })).toBeNull();
  });

  it("opens the plan step on the plan picked on the membership page", async () => {
    savePlanIntent("premium");
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({ slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment" });
    const { unmount } = render(<BusinessSignupFlow redirectStatus={null} />);
    expect((await screen.findByRole("button", { name: /^Premium/ })).getAttribute("aria-pressed")).toBe("true");

    unmount();
    sessionStorage.clear();
    savePlanIntent("basic");
    render(<BusinessSignupFlow redirectStatus={null} />);
    expect((await screen.findByRole("button", { name: /^Basic/ })).getAttribute("aria-pressed")).toBe("true");
  });

  it("says on the plan step that nothing is charged until go-live, and what each plan gives", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({ slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment", status: "pending" });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await screen.findByRole("heading", { name: "Choose your plan" });
    expect(screen.getByText("Your card won't be charged until your listing goes live.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Premium ?\$49\.99 ?\/ month$/ })).toBeTruthy();
    expect(screen.getByText("A spot on our home page")).toBeTruthy();
  });

  it("doesn't promise that to a business whose listing has been live: its plan starts today", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({
      slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment", status: "pending", text_review_required: true,
    });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await screen.findByRole("heading", { name: "Choose your plan" });
    expect(screen.queryByText("Your card won't be charged until your listing goes live.")).toBeNull();
  });

  describe("the plan and promo, across a reload", () => {
    const awaitingPayment = { slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment" };
    const intent = { client_secret: "pi_secret", intent_type: "payment", amount_due_cents: 4999, discount: null, subscription_id: "sub_1" };
    const premium = () => screen.getByRole("button", { name: /^Premium/ });
    const basic = () => screen.getByRole("button", { name: /^Basic/ });
    const promo = () => screen.getByLabelText("Promo code (optional)") as HTMLInputElement;

    beforeEach(() => {
      currentUser = OWNER;
      getMyBusiness.mockResolvedValue(awaitingPayment);
      startBusinessCheckout.mockResolvedValue(intent);
    });

    it("come back after reloading the payment step, and checkout carries on with them", async () => {
      const first = render(<BusinessSignupFlow redirectStatus={null} />);
      await screen.findByRole("heading", { name: "Choose your plan" });
      fireEvent.click(basic());
      type("Promo code (optional)", "pilotbusiness");
      press("Continue with Basic");
      await screen.findByRole("heading", { name: "Add a payment method" });

      first.unmount(); // the reload
      render(<BusinessSignupFlow redirectStatus={null} />);
      await screen.findByRole("heading", { name: "Choose your plan" });
      expect(basic().getAttribute("aria-pressed")).toBe("true");
      expect(promo().value).toBe("pilotbusiness");
      expect(window.sessionStorage.getItem("clf_draft:join-business-plan")).not.toContain("correct horse");

      press("Continue with Basic");
      await screen.findByRole("heading", { name: "Add a payment method" });
      expect(startBusinessCheckout).toHaveBeenLastCalledWith("t", { business_slug: "example-goods", plan: "basic", coupon_code: "PILOTBUSINESS" });
    });

    it("never bring another business's promo back, nor a promo without the plan it was entered with", async () => {
      window.sessionStorage.setItem(
        "clf_draft:join-business-plan",
        JSON.stringify({ business_slug: "another-business", plan: "basic", coupon: "PILOTBUSINESS" })
      );
      render(<BusinessSignupFlow redirectStatus={null} />);
      await screen.findByRole("heading", { name: "Choose your plan" });
      expect(premium().getAttribute("aria-pressed")).toBe("true"); // the default
      expect(promo().value).toBe("");
    });

    it("are forgotten once the business is paid", async () => {
      window.sessionStorage.setItem(
        "clf_draft:join-business-plan",
        JSON.stringify({ business_slug: "example-goods", plan: "premium", coupon: "PILOTBUSINESS" })
      );
      render(<BusinessSignupFlow redirectStatus="succeeded" />);
      await screen.findByRole("heading", { name: "Your plan is set" });
      await waitFor(() => expect(window.sessionStorage.getItem("clf_draft:join-business-plan")).toBeNull());
    });
  });

  it("goes straight to submitting once a finished listing is paid for", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({
      slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment", status: "pending",
      completeness: { percent: 50, ready_to_submit: true, items: [] },
    });
    render(<BusinessSignupFlow redirectStatus="succeeded" />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard/listing/review"));
  });

  it("asks a signed-in admin to sign out, then starts the signup", async () => {
    currentUser = ADMIN;
    render(<BusinessSignupFlow redirectStatus={null} />);
    await screen.findByRole("heading", { name: "Sign out to add a business" });
    expect(screen.getByText("admin@example.com")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cancel" }).getAttribute("href")).toBe("/admin");
    expect(router.replace).not.toHaveBeenCalled();

    press("Sign out and continue");
    await atStart();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
  });

  it("sends an owner who has already paid to the dashboard", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({ slug: "example-goods", name: "Example Goods Co.", billing_status: "active" });
    render(<BusinessSignupFlow redirectStatus={null} />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard"));
  });

  it("puts a bad promo code under the promo field", async () => {
    currentUser = OWNER;
    getMyBusiness.mockResolvedValue({ slug: "example-goods", name: "Example Goods Co.", billing_status: "awaiting_payment" });
    startBusinessCheckout.mockRejectedValue(new ApiError(400, "That promo code isn't valid.", { code: "INVALID_COUPON" }));
    render(<BusinessSignupFlow redirectStatus={null} />);
    await screen.findByRole("heading", { name: "Choose your plan" });
    type("Promo code (optional)", "nope");
    press("Continue with Premium");

    await waitFor(() =>
      expect(startBusinessCheckout).toHaveBeenCalledWith("t", { business_slug: "example-goods", plan: "premium", coupon_code: "NOPE" })
    );
    const field = screen.getByLabelText("Promo code (optional)");
    await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  });
});
