// @vitest-environment jsdom
// StripeCheckout must never leave the person stuck on a disabled "Processing…" button:
// errors from Stripe.js (thrown or returned) and a form that won't load all say what
// happened and let them try again. Stripe.js and its React bindings are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import StripeCheckout, { FAILED_UNEXPECTEDLY, LOAD_ERROR, LOAD_TIMEOUT_MS } from "./StripeCheckout";

const fake = vi.hoisted(() => ({
  stripe: { confirmSetup: vi.fn(), confirmPayment: vi.fn() },
  getStripe: vi.fn(),
  elementFailsToLoad: false,
}));

vi.mock("@/lib/stripe", () => ({ getStripe: () => fake.getStripe() }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: ReactNode }) => <>{children}</>,
  PaymentElement: ({ onLoadError }: { onLoadError?: (event: unknown) => void }) => {
    if (fake.elementFailsToLoad) queueMicrotask(() => onLoadError?.({ elementType: "payment", error: {} }));
    return <div data-testid="payment-element" />;
  },
  useStripe: () => fake.stripe,
  useElements: () => ({}),
}));

beforeEach(() => {
  fake.getStripe.mockResolvedValue(fake.stripe);
  fake.elementFailsToLoad = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = () => screen.getByRole("button", { name: /save card|processing/i }) as HTMLButtonElement;

function renderCheckout(onSuccess = vi.fn()) {
  render(<StripeCheckout clientSecret="seti_secret" mode="setup" returnPath="/dashboard/billing" submitLabel="Save card" onSuccess={onSuccess} />);
  return onSuccess;
}

describe("StripeCheckout", () => {
  it("when Stripe.js throws while confirming, shows an error and brings the button back", async () => {
    fake.stripe.confirmSetup.mockRejectedValue(new Error("network down"));
    const onSuccess = renderCheckout();
    fireEvent.click(button());
    expect(await screen.findByText(FAILED_UNEXPECTEDLY)).toBeTruthy();
    expect(button().disabled).toBe(false);
    expect(button().textContent).toBe("Save card");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("shows Stripe's own message for a declined card, and the button comes back", async () => {
    fake.stripe.confirmSetup.mockResolvedValue({ error: { message: "Your card was declined." } });
    renderCheckout();
    fireEvent.click(button());
    expect(await screen.findByText("Your card was declined.")).toBeTruthy();
    expect(button().disabled).toBe(false);
  });

  it("on success hands over the confirmed intent's id and keeps the button disabled (no second charge)", async () => {
    fake.stripe.confirmSetup.mockResolvedValue({ setupIntent: { id: "seti_1", status: "succeeded" } });
    const onSuccess = renderCheckout();
    fireEvent.click(button());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("seti_1"));
    expect(button().disabled).toBe(true);
  });

  it("confirms a payment in payment mode", async () => {
    fake.stripe.confirmPayment.mockResolvedValue({ paymentIntent: { id: "pi_1", status: "processing" } });
    const onSuccess = vi.fn();
    render(<StripeCheckout clientSecret="pi_secret" returnPath="/signup" submitLabel="Save card" onSuccess={onSuccess} />);
    fireEvent.click(button());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("pi_1"));
    expect(fake.stripe.confirmSetup).not.toHaveBeenCalled();
  });

  it("says so when Stripe.js can't load, and Try again loads it afresh", async () => {
    fake.getStripe.mockRejectedValueOnce(new Error("blocked"));
    renderCheckout();
    expect(await screen.findByText(LOAD_ERROR)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("payment-element")).toBeTruthy();
    expect(fake.getStripe).toHaveBeenCalledTimes(2);
  });

  it("says so when the card form itself fails to load", async () => {
    fake.elementFailsToLoad = true;
    renderCheckout();
    expect(await screen.findByText(LOAD_ERROR)).toBeTruthy();
  });

  it("gives up waiting for a Stripe.js that never loads", async () => {
    vi.useFakeTimers();
    fake.getStripe.mockReturnValue(new Promise(() => {}));
    renderCheckout();
    expect(screen.queryByText(LOAD_ERROR)).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(LOAD_TIMEOUT_MS);
    });
    expect(screen.getByText(LOAD_ERROR)).toBeTruthy();
  });
});
