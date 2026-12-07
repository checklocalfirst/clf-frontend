"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import StripeCheckout from "@/components/StripeCheckout";
import Notice from "@/components/listing/ui/Notice";
import { primaryButtonCls, secondaryLinkCls } from "@/components/listing/ui/StepActions";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { finishCardUpdate, startCardUpdate, UPDATE_CARD_HREF, type CardUpdateResult } from "@/lib/billing/business";
import type { BillingStatus } from "@/lib/billing/plans";

/**
 * "Update card" on /dashboard/billing: the owner enters a new card, it becomes the card the
 * plan bills, and an unpaid invoice is paid with it (PLAN §10.1).
 *
 *   idle ─(Update card, or ?update=card)→ starting ─(POST …/payment-method/setup)→ form
 *   form ─(Stripe confirms the SetupIntent)→ saving ─(POST …/payment-method)→ saved
 *   any step can end in failed, which offers the right retry.
 *
 * A past-due owner sees it first and prominently; the banner and the "payment didn't go
 * through" email link here with ?update=card, which opens the form straight away.
 */

type Step =
  | { name: "idle" }
  | { name: "starting" }
  | { name: "form"; clientSecret: string }
  | { name: "saving"; setupIntentId: string }
  | { name: "saved"; result: CardUpdateResult }
  /** `retry` is where the retry button goes: saving again when Stripe already has the card. */
  | { name: "failed"; message: string; retry: Retry; retryLabel: string };

type Retry = { name: "starting" } | { name: "saving"; setupIntentId: string };

const failed = (message: string, retry: Retry = { name: "starting" }, retryLabel = "Try again"): Step => ({
  name: "failed",
  message,
  retry,
  retryLabel,
});

const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : ERROR_MESSAGES.generic);

const BRANDS: Record<string, string> = {
  amex: "American Express",
  diners: "Diners Club",
  discover: "Discover",
  jcb: "JCB",
  mastercard: "Mastercard",
  unionpay: "UnionPay",
  visa: "Visa",
};

/** { brand: "visa", last4: "4242" } → "Visa ending 4242". */
export function describeCard(card: CardUpdateResult["card"]): string | null {
  if (!card) return null;
  const brand = BRANDS[card.brand] ?? card.brand.charAt(0).toUpperCase() + card.brand.slice(1);
  return `${brand} ending ${card.last4}`;
}

/** What to say once the card is saved. */
export function savedMessage(result: CardUpdateResult): string {
  const card = describeCard(result.card);
  const saved = card ? `Card saved: ${card}.` : "Card saved.";
  if (result.paid_invoice) return `${saved} Your payment went through and your listing is active.`;
  if (result.billing_status === "past_due") return `${saved} Your listing becomes active again once the payment goes through.`;
  return `${saved} Your plan is billed to this card from now on.`;
}

/**
 * A failure after Stripe confirmed the card. A declined payment (402) or a card the API
 * couldn't confirm (400) needs another card; a 409 (no plan to bill) starts over; anything
 * else (offline, a 5xx) retries the save with the same card.
 */
function failedSaving(err: unknown, setupIntentId: string): Step {
  if (err instanceof ApiError && (err.status === 402 || err.status === 400)) {
    return failed(err.message, { name: "starting" }, "Try another card");
  }
  if (err instanceof ApiError && err.status === 409) return failed(err.message);
  return failed(messageOf(err), { name: "saving", setupIntentId });
}

export default function UpdateCard({
  token,
  businessSlug,
  billingStatus,
  onSaved,
}: {
  token: string | null | undefined;
  businessSlug: string;
  billingStatus: BillingStatus;
  /** Called with the business's billing status once the card is saved. */
  onSaved: (status: BillingStatus) => void;
}) {
  const asked = useSearchParams().get("update") === "card";
  const [step, setStep] = useState<Step>(() => (asked ? { name: "starting" } : { name: "idle" }));
  const sectionRef = useRef<HTMLElement>(null);
  const pastDue = billingStatus === "past_due";

  // Arriving from the banner or the email: bring the form into view.
  useEffect(() => {
    if (asked) sectionRef.current?.scrollIntoView?.({ block: "start" });
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the long card form gives way to a short message, the page shrinks and the message
  // can end up off-screen (on a phone, behind the footer): bring it back and focus it.
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step.name !== "saving" && step.name !== "saved" && step.name !== "failed") return;
    sectionRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    resultRef.current?.focus({ preventScroll: true });
  }, [step.name]);

  // The API calls run here, keyed to the step, so a double render can't send them twice
  // and a step left behind ignores its late answer.
  const pending = step.name === "starting" ? "start" : step.name === "saving" ? step.setupIntentId : null;
  useEffect(() => {
    if (!pending || !token) return;
    let current = true;
    const request =
      pending === "start"
        ? startCardUpdate(token, businessSlug).then(
            (setup): Step => ({ name: "form", clientSecret: setup.client_secret }),
            (err): Step => failed(messageOf(err))
          )
        : finishCardUpdate(token, businessSlug, pending).then(
            (result): Step => {
              onSaved(result.billing_status);
              // A reload shouldn't open the form again.
              window.history.replaceState(null, "", window.location.pathname);
              return { name: "saved", result };
            },
            (err): Step => failedSaving(err, pending)
          );
    void request.then((next) => {
      if (current) setStep(next);
    });
    return () => {
      current = false;
    };
    // onSaved is the page's setter wrapper; the request depends only on what's pending.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, token, businessSlug]);

  const start = () => setStep({ name: "starting" });

  return (
    <section
      ref={sectionRef}
      id="update-card"
      aria-labelledby="update-card-title"
      className={`bg-white border rounded-[16px] p-6 md:p-8 flex flex-col gap-4 scroll-mt-28 ${
        pastDue ? "border-red-300 ring-2 ring-red-100" : "border-[#dbe0d9]"
      }`}
    >
      <h3 id="update-card-title" className="font-display font-bold text-[13px] text-[#9ca889] uppercase tracking-widest">
        {pastDue ? "Update your card" : "Payment card"}
      </h3>
      <p className="font-body text-[14px] text-[#423926]">
        {pastDue
          ? "Your last payment didn't go through. Add a new card to pay what's due and keep your listing visible."
          : "Change the card your plan is billed to."}
      </p>

      {step.name === "idle" && (
        <button type="button" onClick={start} className={`self-start ${primaryButtonCls}`}>
          Update card
        </button>
      )}

      {(step.name === "starting" || step.name === "saving") && (
        <p role="status" className="flex items-center gap-3 font-body text-[14px] text-[#596155]">
          <span className="w-5 h-5 border-2 border-[#dbe0d9] border-t-[#2c4a34] rounded-full animate-spin" aria-hidden="true" />
          {step.name === "starting" ? "Opening the secure card form…" : pastDue ? "Saving your card and paying…" : "Saving your card…"}
        </p>
      )}

      {step.name === "form" && (
        <>
          <StripeCheckout
            clientSecret={step.clientSecret}
            mode="setup"
            returnPath={UPDATE_CARD_HREF}
            submitLabel={pastDue ? "Save card and pay" : "Save card"}
            onSuccess={(setupIntentId) =>
              setStep(
                setupIntentId
                  ? { name: "saving", setupIntentId }
                  : failed("We couldn't confirm your new card. Please enter it again.")
              )
            }
          />
          <button type="button" onClick={() => setStep({ name: "idle" })} className={`self-start ${secondaryLinkCls}`}>
            Cancel
          </button>
        </>
      )}

      {step.name === "saved" && (
        <div ref={resultRef} tabIndex={-1} className="outline-none">
          <Notice tone="success" role="status">
            {savedMessage(step.result)}
          </Notice>
        </div>
      )}

      {step.name === "failed" && (
        <>
          <div ref={resultRef} tabIndex={-1} className="outline-none">
            <Notice tone="danger" role="alert">
              {step.message}
            </Notice>
          </div>
          <button type="button" onClick={() => setStep(step.retry)} className={`self-start ${primaryButtonCls}`}>
            {step.retryLabel}
          </button>
        </>
      )}
    </section>
  );
}
