"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import StepFrame from "@/components/listing/ui/StepFrame";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { confirmBusinessPaid } from "@/lib/billing/business";
import { readPlanIntent } from "@/lib/billing/planIntent";
import { getMyBusiness } from "@/lib/business-dashboard";
import { memberSignupHref } from "@/lib/join-now";
import { buildFirst, isListingReady, stepHref } from "@/lib/listing/steps";
import { readOwnerListing } from "@/lib/listing/types";
import { loginHref } from "@/lib/safeRedirect";
import { clearDraft, readDraft, useFormDraft, writeDraft } from "@/lib/useFormDraft";
import {
  decideResume,
  DEFAULT_PLAN_CHOICE,
  EMPTY_JOIN_VALUES,
  INITIAL_JOIN,
  joinPosition,
  joinReducer,
  PLAN_DRAFT_KEY,
  planDraft,
  restorePlanChoice,
  type JoinBusiness,
  type JoinStep,
  type JoinValues,
  type PlanChoice,
  type ResumeInput,
} from "./flow";
import AccountStep from "./steps/AccountStep";
import BusinessDetailsStep from "./steps/BusinessDetailsStep";
import DoneStep from "./steps/DoneStep";
import PaymentStep, { paymentSummary } from "./steps/PaymentStep";
import PlanStep from "./steps/PlanStep";
import SignOutFirstStep from "./steps/SignOutFirstStep";

/** The signed-in owner's business, if it's waiting for payment; null when there's none. */
async function ownBusiness(token: string): Promise<ResumeInput["business"]> {
  try {
    const listing = readOwnerListing(await getMyBusiness(token));
    return {
      slug: listing.slug,
      name: listing.name,
      billing_status: listing.billing_status,
      // The API's own test (hasGoneLive): approved now, or published at some point.
      hasBeenLive: listing.status === "approved" || listing.text_review_required,
      ready: isListingReady(listing),
      buildFirst: buildFirst(listing),
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

function Waiting({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 justify-center font-body text-[14px] text-[#596155]">
      <span className="w-5 h-5 border-2 border-[#dbe0d9] border-t-[#2c4a34] rounded-full animate-spin" aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * /signup?type=business: Account and Business, then the owner builds their listing
 * (/dashboard/listing) and comes back for Plan and Payment.
 * The step order lives in ./flow.ts; this component wires each step to the API.
 *
 * `next` (a safe path, from /signup's ?next=) is the page a shopper came from. The
 * shopper choice and "Log in" keep it, so switching to those still returns them there.
 */
export default function BusinessSignupFlow({
  redirectStatus,
  next = null,
}: {
  redirectStatus: string | null;
  next?: string | null;
}) {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [state, dispatch] = useReducer(joinReducer, INITIAL_JOIN);
  const [values, setValues] = useState<JoinValues>(EMPTY_JOIN_VALUES);
  const [choice, setChoice] = useState<PlanChoice>(DEFAULT_PLAN_CHOICE);
  const [checking, setChecking] = useState(true);
  const [confirming, setConfirming] = useState(false);
  // An admin or shopper is signed in: their home, while we ask them to sign out first.
  const [signOutHome, setSignOutHome] = useState<string | null>(null);
  const decided = useRef(false);

  // Until the account exists, what's typed survives a reload in this tab (never the password).
  const draft = useFormDraft(
    "join-business",
    values,
    (saved) => {
      setValues((v) => ({ ...v, ...saved }));
      if (saved.email || saved.first_name || saved.business_name) dispatch({ type: "draftRestored" });
    },
    { omit: ["password"] }
  );

  // The plan and promo survive a reload from the plan or payment step (see PLAN_DRAFT_KEY),
  // and go once the business is paid.
  const businessSlug = state.business?.slug ?? null;
  useEffect(() => {
    if (state.step === "done") clearDraft(PLAN_DRAFT_KEY);
    else if (businessSlug && (state.step === "plan" || state.step === "payment")) {
      writeDraft(PLAN_DRAFT_KEY, planDraft(businessSlug, choice));
    }
  }, [state.step, businessSlug, choice]);

  const token = user?.access_token ?? null;

  async function confirmPaid(business: JoinBusiness, accessToken: string) {
    setConfirming(true);
    const synced = await confirmBusinessPaid(accessToken, business.slug);
    // Everything's ready: straight on to submitting. (Not before the API has seen the
    // payment, or the review page would ask for a plan again.)
    if (synced && business.ready) return router.replace(stepHref("review"));
    setConfirming(false);
    dispatch({ type: "paid", synced });
  }

  // Decide once, after the session is read, where this visit starts. The signup's own
  // sign-in later doesn't re-run it.
  useEffect(() => {
    if (authLoading || decided.current) return;
    decided.current = true;
    const accessToken = user?.access_token;
    const lookup = user?.accountType === "business" && accessToken ? ownBusiness(accessToken) : Promise.resolve(null);
    lookup
      .then((business) => {
        const decision = decideResume({ accountType: user?.accountType ?? null, business, redirectStatus });
        if (decision.kind === "leave") return router.replace(decision.href);
        if (decision.kind === "signOutFirst") setSignOutHome(decision.home);
        if (decision.kind === "step") {
          const saved = decision.business && restorePlanChoice(readDraft(PLAN_DRAFT_KEY), decision.business.slug);
          const picked = readPlanIntent();
          if (saved && decision.step === "plan") setChoice(saved);
          else if (picked) setChoice((c) => ({ ...c, plan: picked }));
          dispatch({ type: "resume", step: decision.step, business: decision.business });
          if (decision.step === "done" && decision.business && accessToken) {
            void confirmPaid(decision.business, accessToken);
          }
        }
        setChecking(false);
      })
      // Can't tell where they are: the dashboard shows the business's own state and a retry.
      .catch(() => router.replace("/dashboard"));
    // Runs once, when the session is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading]);

  if (checking) return <Waiting>Loading…</Waiting>;

  if (signOutHome) {
    return (
      <StepFrame phase="Sign up" position={null} title="Sign out to add a business" stepKey="signOutFirst">
        <SignOutFirstStep
          email={user?.email ?? null}
          home={signOutHome}
          onSignOut={async () => {
            await logout();
            setSignOutHome(null);
          }}
        />
      </StepFrame>
    );
  }

  const change = (patch: Partial<JoinValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    for (const field of Object.keys(patch)) dispatch({ type: "fieldChanged", field });
  };
  const back = () => dispatch({ type: "back" });

  const screens: Record<JoinStep, { title: string; subtitle?: string; body: ReactNode }> = {
    account: {
      title: "Create your account",
      // One light line a step, in the same voice as the listing's steps (ListingWizard).
      subtitle: "The boring part goes first. It gets better, we promise.",
      body: (
        <AccountStep
          values={values}
          onChange={change}
          taken={state.taken}
          retypePassword={state.retypePassword}
          onContinue={() => dispatch({ type: "continue" })}
        />
      ),
    },
    business: {
      title: "Tell us about your business",
      subtitle: "The easy questions. You already know all the answers.",
      // The account exists: on the way to the listing.
      body: state.business ? (
        <Waiting>Opening your listing…</Waiting>
      ) : (
        <BusinessDetailsStep
          values={values}
          onChange={change}
          onTaken={(taken) => dispatch({ type: "taken", taken })}
          onSignedUp={(business) => {
            draft.clear();
            dispatch({ type: "signedUp", business });
            router.push(stepHref("links"));
          }}
          onBack={back}
        />
      ),
    },
    plan: {
      title: "Choose your plan",
      subtitle: state.business?.ready ? "Your listing is all dressed up. Let's give it somewhere to go." : undefined,
      body:
        state.business && token ? (
          <PlanStep
            token={token}
            businessSlug={state.business.slug}
            startsAtGoLive={!state.business.hasBeenLive}
            choice={choice}
            onChange={setChoice}
            onReady={(intent) => dispatch({ type: "checkoutReady", intent })}
            onAlreadyPaid={() => state.business && void confirmPaid(state.business, token)}
          />
        ) : null,
    },
    payment: {
      title: "Add a payment method",
      subtitle: state.intent ? paymentSummary(state.intent, choice.plan) : undefined,
      body:
        confirming ? (
          <Waiting>Confirming your payment…</Waiting>
        ) : state.intent && state.business && token ? (
          <PaymentStep
            intent={state.intent}
            onPaid={() => state.business && void confirmPaid(state.business, token)}
            onChangePlan={back}
          />
        ) : null,
    },
    done: {
      title: "Your plan is set",
      subtitle: state.business?.ready
        ? "One thing left, and it's the fun one: submit your listing."
        : "Next, build your listing. Your progress is saved as you continue, so you can stop anytime.",
      body: confirming ? (
        <Waiting>Confirming your payment…</Waiting>
      ) : (
        <DoneStep ready={state.business?.ready === true} syncPending={state.syncPending} />
      ),
    },
  };

  const screen = screens[state.step];
  const signedUp = state.business !== null;

  return (
    <div className="flex flex-col gap-5 w-full">
      <StepFrame
        phase="Sign up"
        position={joinPosition(state.step, state.business)}
        title={screen.title}
        subtitle={screen.subtitle}
        stepKey={state.step}
      >
        {screen.body}
      </StepFrame>
      {!signedUp && (
        <p className="font-body text-[13px] text-[#596155]">
          Already have an account?{" "}
          <Link href={loginHref({ next })} className="text-[#2c4a34] underline hover:text-[#253022]">
            Log in
          </Link>
          <br />
          Just here to shop?{" "}
          <Link href={memberSignupHref(next)} className="text-[#2c4a34] underline hover:text-[#253022]">
            Make a free shopper account
          </Link>
        </p>
      )}
    </div>
  );
}
