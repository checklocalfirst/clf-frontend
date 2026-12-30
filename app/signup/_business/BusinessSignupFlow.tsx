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
import StartStep from "./steps/StartStep";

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
 * /signup?type=business: Start, Account, Business, Plan, Payment, You're in (PLAN §10.1).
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
      <StepFrame phase="Join" position={null} title="Sign out to add a business" stepKey="signOutFirst">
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
    start: {
      title: "Let's get your business listed",
      subtitle: "Set up your account and your listing in one go. Your progress is saved as you continue.",
      body: <StartStep onBusiness={() => dispatch({ type: "continue" })} onShopper={() => router.push(memberSignupHref(next))} />,
    },
    account: {
      title: "Create your account",
      subtitle: "You'll sign in to your dashboard with this email and password.",
      body: (
        <AccountStep
          values={values}
          onChange={change}
          taken={state.taken}
          retypePassword={state.retypePassword}
          onContinue={() => dispatch({ type: "continue" })}
          onBack={back}
        />
      ),
    },
    business: {
      title: "Tell us about your business",
      body: (
        <BusinessDetailsStep
          values={values}
          onChange={change}
          onTaken={(taken) => dispatch({ type: "taken", taken })}
          onSignedUp={(business) => {
            draft.clear();
            dispatch({ type: "signedUp", business });
          }}
          onBack={back}
        />
      ),
    },
    plan: {
      title: "Choose your plan",
      body:
        state.business && token ? (
          <PlanStep
            token={token}
            businessSlug={state.business.slug}
            startsAtGoLive={!state.business.hasBeenLive}
            choice={choice}
            onChange={setChoice}
            onReady={(intent) => dispatch({ type: "checkoutReady", intent })}
            onAlreadyPaid={() => dispatch({ type: "paid", synced: true })}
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
      title: values.first_name.trim() ? `You're in, ${values.first_name.trim()}` : "You're in",
      subtitle: `${state.syncPending ? "" : "Your membership is active. "}Next, build your listing. Your progress is saved as you continue, so you can stop anytime.`,
      body: confirming ? (
        <Waiting>Confirming your payment…</Waiting>
      ) : (
        <DoneStep email={user?.email ?? null} syncPending={state.syncPending} />
      ),
    },
  };

  const screen = screens[state.step];
  const signedUp = state.business !== null;

  return (
    <div className="flex flex-col gap-5 w-full">
      <StepFrame
        phase="Join"
        position={state.step === "done" ? null : joinPosition(state.step)}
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
        </p>
      )}
    </div>
  );
}
