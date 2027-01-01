"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe, StripeElementsOptions, StripeError } from "@stripe/stripe-js";
import { getStripe } from "@/lib/stripe";

const appearance: StripeElementsOptions["appearance"] = {
  variables: {
    colorPrimary: "#2c4a34",
    colorBackground: "#ffffff",
    colorText: "#423926",
    colorDanger: "#dc2626",
    fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
    borderRadius: "8px",
  },
};

export const LOAD_ERROR =
  "We couldn't load the secure payment form. An ad or tracker blocker may be blocking Stripe: " +
  "allow js.stripe.com (or try another browser), then try again.";

/** How long to wait for Stripe.js before saying it didn't load (a stalled network never errors). */
export const LOAD_TIMEOUT_MS = 20_000;

const fonts: StripeElementsOptions["fonts"] = [
  { cssSrc: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&display=swap" },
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
  /** Called once Stripe confirms. Gets the confirmed intent's id (null if Stripe didn't return it). */
  onSuccess: (intentId: string | null) => void;
  returnPath: string;
  submitLabel?: string;
  mode?: CheckoutMode;
  /** Shown between the card form and the button, e.g. the amount due today. */
  beforeSubmit?: ReactNode;
}

export const FAILED = "Payment could not be completed. Please try again.";
/** Stripe.js itself failed mid-way (lost connection, a script error): nothing was confirmed. */
export const FAILED_UNEXPECTEDLY =
  "We couldn't reach our payment provider, so nothing was saved or charged. Check your connection and try again.";

/**
 * Errors the Payment Element already shows next to the card fields ("Your card was
 * declined.", "Your card number is incomplete."). Showing them in our alert as well put two
 * nearly identical messages on screen, so for these the card form itself is brought into
 * view and focused instead. Every other error gets the alert.
 */
const SHOWN_BY_CARD_FORM = new Set<StripeError["type"]>(["card_error", "validation_error"]);

/** What Stripe answers when the intent was already confirmed, e.g. in another tab. */
const ALREADY_CONFIRMED = new Set(["payment_intent_unexpected_state", "setup_intent_unexpected_state"]);

/**
 * When confirming failed only because the intent was confirmed already (another tab paid
 * first, or a double submit), the id of that intent: the payment went through, so this is
 * a success. Null for a real failure.
 */
async function confirmedElsewhere(
  stripe: Stripe,
  mode: CheckoutMode,
  clientSecret: string,
  error: StripeError
): Promise<{ id: string } | null> {
  if (!error.code || !ALREADY_CONFIRMED.has(error.code)) return null;
  const intent =
    mode === "setup"
      ? (error.setup_intent ?? (await stripe.retrieveSetupIntent(clientSecret)).setupIntent)
      : (error.payment_intent ?? (await stripe.retrievePaymentIntent(clientSecret)).paymentIntent);
  return intent && (intent.status === "succeeded" || intent.status === "processing") ? { id: intent.id } : null;
}

function CheckoutForm({
  clientSecret,
  onSuccess,
  returnPath,
  submitLabel = "Pay now",
  mode = "payment",
  beforeSubmit,
  onLoadError,
}: CheckoutFormProps & { clientSecret: string; onLoadError: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  /** Bumped when the card form is showing a problem, to bring it into view. */
  const [cardProblem, setCardProblem] = useState(0);
  const alertRef = useRef<HTMLDivElement>(null);
  const cardFormRef = useRef<HTMLDivElement>(null);

  // The alert is above the card form, often off-screen by the time someone presses the
  // button (on a phone, far above it): bring it into view and move focus to it.
  useEffect(() => {
    if (!error) return;
    alertRef.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    alertRef.current?.focus({ preventScroll: true });
  }, [error]);

  // Same for a problem the card form shows itself: scroll to it and focus the card fields.
  useEffect(() => {
    if (!cardProblem) return;
    cardFormRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" }); // its top: the card fields and their message
    elements?.getElement("payment")?.focus();
  }, [cardProblem, elements]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || loading) return;

    setLoading(true);
    setError("");

    // Cards confirm in place (3-D Secure opens in a modal); only redirect-based methods
    // leave the page and come back to returnPath with Stripe's redirect_status added.
    const confirmParams = {
      elements,
      confirmParams: { return_url: `${window.location.origin}${returnPath}` },
      redirect: "if_required" as const,
    };

    // Whatever happens, the button comes back unless Stripe confirmed: a thrown error used to
    // leave it disabled ("Processing…") for good.
    let confirmed = false;
    try {
      const result =
        mode === "setup"
          ? await stripe
              .confirmSetup(confirmParams)
              .then((r) => ({ error: r.error, status: r.setupIntent?.status, id: r.setupIntent?.id }))
          : await stripe
              .confirmPayment(confirmParams)
              .then((r) => ({ error: r.error, status: r.paymentIntent?.status, id: r.paymentIntent?.id }));

      const elsewhere = result.error ? await confirmedElsewhere(stripe, mode, clientSecret, result.error) : null;
      if (elsewhere) {
        confirmed = true;
        onSuccess(elsewhere.id);
      } else if (result.error && SHOWN_BY_CARD_FORM.has(result.error.type)) {
        setCardProblem((n) => n + 1);
      } else if (result.error) {
        // Stripe's own messages are written for the person paying.
        setError(result.error.message ?? FAILED);
      } else if (result.status === "succeeded" || result.status === "processing") {
        confirmed = true;
        onSuccess(result.id ?? null);
      } else {
        setError(FAILED);
      }
    } catch {
      setError(FAILED_UNEXPECTEDLY);
    } finally {
      // After a confirmation the parent moves on; keeping the button disabled stops a second charge.
      if (!confirmed) setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">
      {error && (
        <div ref={alertRef} role="alert" tabIndex={-1} className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3 scroll-mt-28 outline-none">
          <p className="font-body text-[13px] text-red-700">{error}</p>
        </div>
      )}
      <div ref={cardFormRef} className="scroll-mt-28">
        {/* The card fields open straight away rather than behind a "Card" row to tap. */}
        <PaymentElement
          onLoadError={onLoadError}
          options={{
            layout: { type: "accordion", defaultCollapsed: false },
            // Card, Apple Pay and Google Pay only. The API leaves out the rest (Amazon Pay...).
            wallets: { applePay: "auto", googlePay: "auto", link: "never" },
          }}
        />
      </div>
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
 * Shared by business signup's Payment step, "Update card" on the billing page and the
 * member Premium upgrade.
 *
 * Nothing here can leave the person stuck: if Stripe.js or the card form doesn't load
 * (a blocker, no network) they're told and can try again, and if confirming fails in any
 * way the error shows and the button comes back.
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
  // <Elements> awaits the load without handling a failure, which surfaced as an uncaught
  // error (and a Sentry report) on every blocked load. It gets a load that settles to null
  // instead; the effect below reports the real failure.
  const elementsStripe = useMemo(() => stripePromise.catch(() => null), [stripePromise]);

  // If Stripe.js never loads, <Elements> just waits and the pay button stays disabled
  // with no explanation, so watch the load (with a time limit) and say what happened.
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      if (current) setLoadFailed(true);
    }, LOAD_TIMEOUT_MS);
    stripePromise
      .then((stripe) => {
        clearTimeout(timer);
        if (current && !stripe) setLoadFailed(true);
      })
      .catch(() => {
        clearTimeout(timer);
        if (current) setLoadFailed(true);
      });
    return () => {
      current = false;
      clearTimeout(timer);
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
    <Elements key={attempt} stripe={elementsStripe} options={options}>
      <CheckoutForm {...formProps} clientSecret={clientSecret} onLoadError={() => setLoadFailed(true)} />
    </Elements>
  );
}
