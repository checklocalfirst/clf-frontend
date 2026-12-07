// The membership helpers: their API calls, the read-back after an upgrade, and the words
// the billing page shows (dates in Pacific time; money stated exactly or honestly bounded).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelConfirmText,
  cancelMembership,
  formatBillingDate,
  keepMembership,
  MAX_UPGRADE_CENTS,
  readMembership,
  upgradeConfirmText,
  upgradeToPremium,
  waitForPlan,
} from "./membership";

const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const SNAPSHOT = { billing_status: "active", plan: "basic", current_period_end: "2027-01-07T01:00:12.000Z" };

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? JSON.parse(String(init.body)) : undefined };
};

describe("API calls", () => {
  it("upgradeToPremium sends the preview's proration date, so the charge matches what was shown", async () => {
    fetchMock.mockReturnValue(answer({ success: true, message: "Upgrade payment confirmed" }));
    await expect(upgradeToPremium("t", "nest goods", 1_796_605_237)).resolves.toBeUndefined();
    expect(lastCall()).toMatchObject({ url: expect.stringMatching(/\/stripe\/business\/nest%20goods\/upgrade$/), method: "POST", body: { proration_date: 1_796_605_237 } });
  });

  it("upgradeToPremium without a preview sends an empty body (Stripe prorates from now)", async () => {
    fetchMock.mockReturnValue(answer({ success: true, message: "ok" }));
    await upgradeToPremium("t", "nest");
    expect(lastCall().body).toEqual({});
  });

  it("cancel and keep answer with the membership, cancel_at included", async () => {
    fetchMock.mockReturnValue(answer({ success: true, data: { ...SNAPSHOT, cancel_at: SNAPSHOT.current_period_end } }));
    await expect(cancelMembership("t", "nest")).resolves.toMatchObject({ cancel_at: SNAPSHOT.current_period_end });
    expect(lastCall()).toMatchObject({ url: expect.stringMatching(/\/stripe\/business\/nest\/cancel$/), method: "POST" });

    fetchMock.mockReturnValue(answer({ success: true, data: { ...SNAPSHOT, cancel_at: null } }));
    await expect(keepMembership("t", "nest")).resolves.toMatchObject({ cancel_at: null });
    expect(lastCall()).toMatchObject({ url: expect.stringMatching(/\/billing\/business\/keep$/), body: { business_slug: "nest" } });
  });

  it("readMembership treats an older API's missing cancel_at as renewing", () => {
    expect(readMembership({ billing_status: "active", plan: "basic", current_period_end: null }).cancel_at).toBeNull();
  });
});

describe("waitForPlan", () => {
  it("reads the plan back through sync until it matches", async () => {
    fetchMock
      .mockReturnValueOnce(answer({ success: true, data: { ...SNAPSHOT, cancel_at: null } }))
      .mockReturnValueOnce(answer({ error: "Stripe hiccup" }, 500))
      .mockReturnValueOnce(answer({ success: true, data: { ...SNAPSHOT, plan: "premium", cancel_at: null } }));
    const membership = await waitForPlan("t", "nest", "premium", { attempts: 5, delayMs: 0 });
    expect(membership).toMatchObject({ plan: "premium" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(lastCall()).toMatchObject({ url: expect.stringMatching(/\/billing\/business\/sync$/), body: { business_slug: "nest" } });
  });

  it("gives up with null after every try", async () => {
    fetchMock.mockImplementation(() => answer({ success: true, data: { ...SNAPSHOT, cancel_at: null } }));
    await expect(waitForPlan("t", "nest", "premium", { attempts: 3, delayMs: 0 })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("wording", () => {
  it("dates are Pacific time, like the emails: 01:00 UTC on Jan 7 is January 6 in Reno", () => {
    expect(formatBillingDate("2027-01-07T01:00:12.000Z")).toBe("January 6, 2027");
  });

  it("upgrade: the exact amount, nothing due, or (no preview) prorated and at most the monthly difference", () => {
    const preview = { amount_due_cents: 3000, currency: "usd", proration_date: 1, current_period_end: "2027-01-07T01:00:12.000Z" };
    expect(upgradeConfirmText(preview)).toEqual({
      body: "You'll be charged $30.00 today, the prorated difference for the rest of this billing period. Your membership then renews as Premium on January 6, 2027.",
      confirmLabel: "Pay $30.00 and upgrade",
    });
    expect(upgradeConfirmText({ ...preview, amount_due_cents: 0 }).body).toBe("Nothing is due today. Your membership then renews as Premium on January 6, 2027.");
    expect(MAX_UPGRADE_CENTS).toBe(3000);
    expect(upgradeConfirmText(null).body).toBe(
      "You'll be charged the prorated difference between Basic and Premium for the rest of this billing period today, up to $30.00. Your membership then renews as Premium."
    );
  });

  it("cancel: when the listing stays live until, and that it can be kept", () => {
    expect(cancelConfirmText("2027-01-07T01:00:12.000Z")).toBe(
      "Your listing stays live until January 6, 2027, then it's removed from Check Local First. You can keep your membership any time before then."
    );
    expect(cancelConfirmText(null)).toContain("until the end of your current billing period");
  });

  it("no person named, no promised turnaround", () => {
    const all = [upgradeConfirmText(null).body, cancelConfirmText(null)].join(" ");
    expect(all).not.toMatch(/\b(Tessa|within|hours?|days?|soon|shortly)\b/i);
  });
});
