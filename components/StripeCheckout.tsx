"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js";
import { getStripe } from "@/lib/stripe";

const appearance: StripeElementsOptions["appearance"] = {
  variables: {
    colorPrimary: "#2c4a34",
    colorBackground: "#ffffff",
    colorText: "#423926",
    colorDanger: "#dc2626",
    fontFamily: "'Fragment Mono', monospace",
    borderRadius: "8px",
  },
};

const LOAD_ERROR =
  "We couldn't load the secure payment form. An ad or tracker blocker may be blocking Stripe: " +
  "allow js.stripe.com (or try another browser), then try again.";

const fonts: StripeElementsOptions["fonts"] = [
  { cssSrc: "https://fonts.googleapis.com/css2?family=Fragment+Mono&display=swap" },
];

function PayButton({
  loading,
  submitLabel,
}: {
  loading: boolean;
  submitLabel: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  return (
    <button
      type="submit"
      disabled={!stripe || !elements || loading}
      className="w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {loading ? "Processing…" : submitLabel}
    </button>
  );
}

/** What confirming a PaymentIntent or SetupIntent means for the person. */
export type CheckoutMode = "payment" | "setup";

interface CheckoutFormProps {
  onSuccess: () => void;
  returnPath: string;
  submitLabel?: string;
  mode?: CheckoutMode;
  /** Shown between the card form and the button, e.g. the amount due today. */
  beforeSubmit?: ReactNode;
}

const FAILED = "Payment could not be completed. Please try again.";

function CheckoutForm({ onSuccess, returnPath, submitLabel = "Pay now", mode = "payment", beforeSubmit }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    setError("");

    // Cards confirm in place (3-D Secure opens in a modal); only redirect-based methods
    // leave the page and come back to returnPath with Stripe's redirect_status added.
    const confirmParams = {
      elements,
      confirmParams: { return_url: `${window.location.origin}${returnPath}` },
      redirect: "if_required" as const,
    };

    const result =
      mode === "setup"
        ? await stripe.confirmSetup(confirmParams).then((r) => ({ error: r.error, status: r.setupIntent?.status }))
        : await stripe.confirmPayment(confirmParams).then((r) => ({ error: r.error, status: r.paymentIntent?.status }));

    if (result.error) {
      // Stripe's own messages are written for the person paying ("Your card was declined.").
      setError(result.error.message ?? FAILED);
      setLoading(false);
      return;
    }
    if (result.status === "succeeded" || result.status === "processing") {
      onSuccess();
    } else {
      setError(FAILED);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3">
          <p className="font-body text-[13px] text-red-700">{error}</p>
        </div>
      )}
      <PaymentElement />
      {beforeSubmit}
      <PayButton loading={loading} submitLabel={submitLabel} />
    </form>
  );
}

/**
 * Mounts a Stripe Payment Element for the given client_secret.
 * `mode: "setup"` confirms a SetupIntent (card saved, not charged) instead of a
 * PaymentIntent: pass the API's `intent_type`, which is "setup" when a coupon such as
 * PILOTBUSINESS makes the first invoice free.
 * Shared by business signup's Payment step and the member Premium upgrade.
 */
export default function StripeCheckout({
  clientSecret,
  ...formProps
}: CheckoutFormProps & { clientSecret: string }) {
  const options: StripeElementsOptions = { clientSecret, appearance, fonts };
  // Each retry gets a fresh load and a fresh <Elements> (its `stripe` prop can't change).
  const [attempt, setAttempt] = useState(0);
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null>>(() => getStripe());
  const [loadFailed, setLoadFailed] = useState(false);

  // If Stripe.js never loads, <Elements> just waits and the pay button stays disabled
  // with no explanation, so watch the load and say what happened.
  useEffect(() => {
    let current = true;
    stripePromise
      .then((stripe) => {
        if (current && !stripe) setLoadFailed(true);
      })
      .catch(() => {
        if (current) setLoadFailed(true);
      });
    return () => {
      current = false;
    };
  }, [stripePromise]);

  if (loadFailed) {
    return (
      <div role="alert" className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3 flex flex-col gap-3">
        <p className="font-body text-[13px] text-red-700">{LOAD_ERROR}</p>
        <button
          type="button"
          onClick={() => {
            setLoadFailed(false);
            setStripePromise(getStripe());
            setAttempt((n) => n + 1);
          }}
          className="self-start font-display font-bold text-[13px] text-[#2c4a34] uppercase underline cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <Elements key={attempt} stripe={stripePromise} options={options}>
      <CheckoutForm {...formProps} />
    </Elements>
  );
}
