// @vitest-environment jsdom
// StripeCheckout must never leave the person stuck on a disabled "Processing…" button:
// errors from Stripe.js (thrown or returned) and a form that won't load all say what
// happened and let them try again. Stripe.js and its React bindings are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import StripeCheckout, { FAILED_UNEXPECTEDLY, LOAD_ERROR, LOAD_TIMEOUT_MS } from "./StripeCheckout";

const fake = vi.hoisted(() => ({
  stripe: { confirmSetup: vi.fn(), confirmPayment: vi.fn(), retrievePaymentIntent: vi.fn(), retrieveSetupIntent: vi.fn() },
  getStripe: vi.fn(),
  elementFailsToLoad: false,
  paymentElement: { focus: vi.fn() },
}));

vi.mock("@/lib/stripe", () => ({ getStripe: () => fake.getStripe() }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: ReactNode }) => <>{children}</>,
  PaymentElement: ({ onLoadError }: { onLoadError?: (event: unknown) => void }) => {
    if (fake.elementFailsToLoad) queueMicrotask(() => onLoadError?.({ elementType: "payment", error: {} }));
    return <div data-testid="payment-element" />;
  },
  useStripe: () => fake.stripe,
  useElements: () => ({ getElement: () => fake.paymentElement }),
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

  it("leaves a declined card's message to the card form (no second copy), brings it into view, and the button comes back", async () => {
    const scrolled = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrolled;
    fake.stripe.confirmSetup.mockResolvedValue({ error: { type: "card_error", code: "card_declined", message: "Your card was declined." } });
    renderCheckout();
    fireEvent.click(button());
    await waitFor(() => expect(fake.paymentElement.focus).toHaveBeenCalled());
    expect(scrolled).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button().disabled).toBe(false);
  });

  it("shows other Stripe errors in one alert, scrolled into view and focused", async () => {
    const scrolled = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrolled;
    fake.stripe.confirmSetup.mockResolvedValue({ error: { type: "invalid_request_error", message: "This card form has expired. Reload the page." } });
    renderCheckout();
    fireEvent.click(button());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("This card form has expired. Reload the page.");
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(scrolled).toHaveBeenCalled();
    expect(button().disabled).toBe(false);
  });

  it("treats a payment another tab already made as a success, not an error", async () => {
    fake.stripe.confirmPayment.mockResolvedValue({
      error: {
        type: "invalid_request_error",
        code: "payment_intent_unexpected_state",
        message: "A processing error occurred.",
        payment_intent: { id: "pi_1", status: "succeeded" },
      },
    });
    const onSuccess = vi.fn();
    render(<StripeCheckout clientSecret="pi_secret" returnPath="/signup" submitLabel="Save card" onSuccess={onSuccess} />);
    fireEvent.click(button());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("pi_1"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks Stripe when the error doesn't say, and saves a card another tab already saved", async () => {
    fake.stripe.confirmSetup.mockResolvedValue({
      error: { type: "invalid_request_error", code: "setup_intent_unexpected_state", message: "A processing error occurred." },
    });
    fake.stripe.retrieveSetupIntent.mockResolvedValue({ setupIntent: { id: "seti_1", status: "succeeded" } });
    const onSuccess = renderCheckout();
    fireEvent.click(button());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("seti_1"));
    expect(fake.stripe.retrieveSetupIntent).toHaveBeenCalledWith("seti_secret");
  });

  it("still reports an unexpected state when the intent didn't go through", async () => {
    fake.stripe.confirmPayment.mockResolvedValue({
      error: { type: "invalid_request_error", code: "payment_intent_unexpected_state", message: "A processing error occurred.", payment_intent: { id: "pi_1", status: "canceled" } },
    });
    const onSuccess = vi.fn();
    render(<StripeCheckout clientSecret="pi_secret" returnPath="/signup" submitLabel="Save card" onSuccess={onSuccess} />);
    fireEvent.click(button());
    expect(await screen.findByText("A processing error occurred.")).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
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
