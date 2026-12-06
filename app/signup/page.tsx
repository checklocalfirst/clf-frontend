"use client";

import Link from "next/link";
import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StripeCheckout from "@/components/StripeCheckout";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, accountHomeFor } from "@/lib/auth";
import {
  normalizeEmail,
  normalizeFields,
  normalizePhoneForDisplay,
  normalizeState,
  normalizeZip,
} from "@/lib/normalize";
import { safeNextPath } from "@/lib/safeRedirect";
import { useFormDraft } from "@/lib/useFormDraft";
import { useFormSubmit } from "@/lib/useFormSubmit";

type AccountType = "personal" | "business";
type BusinessTier = "basic" | "premium";

const labelCls = "font-body font-semibold text-[13px] text-[#423926]";
const submitCls =
  "w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

const COPY = {
  backToHome: "← Back to home",
  heading: "CREATE YOUR ACCOUNT",
  subheading: "Join the Check Local First community.",
  personalToggle: "PERSONAL ACCOUNT",
  businessToggle: "BUSINESS ACCOUNT",
  passwordMismatch: "Passwords do not match.",
  personal: {
    submitIdle: "CREATE ACCOUNT",
    submitLoading: "Creating account...",
    phoneHint: "Optional. A 10-digit US number.",
  },
  business: {
    ownerSection: "ACCOUNT OWNER",
    infoSection: "BUSINESS INFO",
    descriptionLabel: "Description",
    planLabel: "Plan",
    basicTier: "BASIC",
    basicPrice: "$19.99/month",
    premiumTier: "PREMIUM",
    premiumPrice: "$49.99/month",
    couponLabel: "Coupon Code (optional)",
    couponPlaceholder: "Enter a code",
    submitIdle: "CONTINUE TO PAYMENT",
    submitLoading: "Submitting...",
    paymentIntro: "Your business info is saved — enter payment details to finish signing up.",
    noChargeNotice: "No charge today — your card will be saved and billing starts automatically once your free period ends.",
    discountApplied: "Coupon applied — your discount is reflected below.",
    paymentSubmitLabel: "COMPLETE SIGNUP",
    successHeading: "Payment received!",
    successBody: "Check your email for a link to set up your login and finish activating your business account.",
  },
  alreadyHaveAccount: "Already have an account?",
  logIn: "Log in",
};

export default function SignupPage() {
  return (
    <>
      <Header />

      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center py-8 px-4 md:py-14">
        <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-5 w-full max-w-[520px]">
          <Link
            href="/"
            className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors"
          >
            {COPY.backToHome}
          </Link>

          <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none">
            {COPY.heading}
          </h1>

          <p className="font-body text-[14px] text-[#b7a78c]">{COPY.subheading}</p>

          {/* Reads ?type= and ?next= from the URL, so it renders in the browser
              (useSearchParams needs a Suspense boundary on a prerendered page). */}
          <Suspense fallback={null}>
            <SignupForms />
          </Suspense>

          <p className="font-body text-[13px] text-[#b7a78c]">
            {COPY.alreadyHaveAccount}{" "}
            <Link
              href="/login"
              className="text-[#2c4a34] underline hover:text-[#253022] transition-colors"
            >
              {COPY.logIn}
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
}

function SignupForms() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  // /signup?type=business opens straight on the business form.
  const [accountType, setAccountType] = useState<AccountType>(
    searchParams.get("type") === "business" ? "business" : "personal"
  );
  const next = safeNextPath(searchParams.get("next"));

  // Already signed in — bounce to the account home rather than showing the form again.
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(accountHomeFor(user.accountType));
    }
  }, [authLoading, user, router]);

  const toggleCls = (active: boolean) =>
    `px-5 py-[10px] rounded-full font-display font-bold text-[13px] transition-colors cursor-pointer ${
      active ? "bg-[#2c4a34] text-white" : "bg-white border border-[#dbe0d9] text-[#423926]"
    }`;

  return (
    <>
      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          aria-pressed={accountType === "personal"}
          onClick={() => setAccountType("personal")}
          className={toggleCls(accountType === "personal")}
        >
          {COPY.personalToggle}
        </button>
        <button
          type="button"
          aria-pressed={accountType === "business"}
          onClick={() => setAccountType("business")}
          className={toggleCls(accountType === "business")}
        >
          {COPY.businessToggle}
        </button>
      </div>

      {accountType === "personal" ? <PersonalSignupForm next={next} /> : <BusinessSignup />}
    </>
  );
}

/* ── Personal account ─────────────────────────────────────────────────── */

function PersonalSignupForm({ next }: { next: string | null }) {
  const router = useRouter();
  // API field names on the left; this form's input ids on the right.
  const form = useFormSubmit({
    fields: {
      firstname: { label: "First name", id: "firstName" },
      lastname: { label: "Last name", id: "lastName" },
      email: "Email",
      phone: "Phone",
      password: "Password",
      confirmPassword: "Confirm password",
    },
  });

  const handleSubmit = form.handleSubmit(async (e) => {
    const fd = new FormData(e.currentTarget);
    const text = (name: string) => String(fd.get(name) ?? "");
    const password = text("password");

    if (password !== text("confirmPassword")) {
      throw ApiError.validation({ confirmPassword: COPY.passwordMismatch });
    }

    // Phone is optional: leave it out when blank (the API rejects ""), otherwise send
    // the 10 digits it stores.
    const { values, fields } = normalizeFields(
      {
        firstname: text("firstName"),
        lastname: text("lastName"),
        email: text("email"),
        phone: text("phone"),
        password,
      },
      { email: "email", phone: { rule: "phone", optional: true } }
    );
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);

    await apiFetch("/auth/signup/user", { method: "POST", body: JSON.stringify(values) });
    router.push(next ? `/login?registered=1&next=${encodeURIComponent(next)}` : "/login?registered=1");
  });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">
      <ErrorSummary {...form.summary} />

      <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
        <FormField label="First Name" {...form.field("firstname")} autoComplete="given-name" className="flex-1" />
        <FormField label="Last Name" {...form.field("lastname")} autoComplete="family-name" className="flex-1" />
      </div>
      <FormField
        label="Email"
        {...form.field("email")}
        type="email"
        autoComplete="email"
        normalize={normalizeEmail}
      />
      <FormField
        label="Phone"
        {...form.field("phone")}
        type="tel"
        autoComplete="tel"
        placeholder="(775) 555-0142"
        hint={COPY.personal.phoneHint}
        normalize={normalizePhoneForDisplay}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
        <FormField
          label="Password"
          {...form.field("password")}
          type="password"
          autoComplete="new-password"
          className="flex-1"
        />
        <FormField
          label="Confirm Password"
          {...form.field("confirmPassword")}
          type="password"
          autoComplete="new-password"
          className="flex-1"
        />
      </div>
      <button type="submit" disabled={form.submitting} className={submitCls}>
        {form.submitting ? COPY.personal.submitLoading : COPY.personal.submitIdle}
      </button>
    </form>
  );
}

/* ── Business account: details → payment → done ──────────────────────── */

const EMPTY_BUSINESS = {
  firstname: "",
  lastname: "",
  name: "",
  email: "",
  phone: "",
  description: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  coupon_code: "",
  business_tier: "basic" as BusinessTier,
};

type BusinessValues = typeof EMPTY_BUSINESS;

interface CheckoutIntent {
  client_secret: string;
  mode: "payment" | "setup";
  discount_applied?: boolean;
}

function BusinessSignup() {
  const [step, setStep] = useState<"form" | "payment" | "success">("form");
  const [intent, setIntent] = useState<CheckoutIntent | null>(null);
  const [values, setValues] = useState<BusinessValues>(EMPTY_BUSINESS);
  // Keep what they typed if they reload or come back (this tab only).
  const draft = useFormDraft("signup-business", values, (saved) => setValues((v) => ({ ...v, ...saved })));

  const form = useFormSubmit({
    fields: {
      firstname: { label: "First name", id: "ownerFirstName" },
      lastname: { label: "Last name", id: "ownerLastName" },
      name: { label: "Business name", id: "businessName" },
      email: { label: "Business email", id: "businessEmail" },
      phone: { label: "Business phone", id: "businessPhone" },
      description: "Description",
      address: { label: "Street address", id: "streetAddress" },
      city: "City",
      state: "State",
      zip: "ZIP",
      business_tier: { label: "Plan", id: "businessTier" },
      coupon_code: { label: "Coupon code", id: "couponCode" },
    },
  });

  function set<K extends keyof BusinessValues>(key: K, value: BusinessValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  const handleSubmit = form.handleSubmit(async () => {
    const { coupon_code, ...details } = values;
    // Same cleanup the API does, so format problems show here before anything is sent.
    const { values: payload, fields } = normalizeFields(details, {
      email: "email",
      phone: "phone",
      state: "state",
      zip: "zip",
    });
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    const couponCode = coupon_code.trim();
    const data = await apiFetch<CheckoutIntent>("/stripe/signup/business/checkout", {
      method: "POST",
      body: JSON.stringify({ ...payload, ...(couponCode ? { coupon_code: couponCode } : {}) }),
    });
    setIntent(data);
    setStep("payment");
  });

  if (step === "payment" && intent) {
    return (
      <div className="flex flex-col gap-5 w-full">
        <p className="font-body text-[13px] text-[#596155]">{COPY.business.paymentIntro}</p>
        {intent.discount_applied && (
          <div className="bg-[#f0f5ee] border border-[#9ca889] rounded-[8px] px-4 py-3">
            <p className="font-body text-[13px] text-[#2c4a34]">
              {intent.mode === "setup" ? COPY.business.noChargeNotice : COPY.business.discountApplied}
            </p>
          </div>
        )}
        <StripeCheckout
          clientSecret={intent.client_secret}
          returnPath="/signup"
          submitLabel={COPY.business.paymentSubmitLabel}
          mode={intent.mode}
          onSuccess={() => {
            draft.clear();
            setStep("success");
          }}
        />
      </div>
    );
  }

  if (step === "success") {
    return (
      <div className="flex flex-col gap-4 items-center text-center py-4">
        <div className="w-12 h-12 rounded-full bg-[#f0f5ee] border border-[#9ca889] flex items-center justify-center">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M3 10h14M10 3l7 7-7 7" stroke="#2c4a34" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h2 className="font-display font-bold text-[20px] text-[#423926]">{COPY.business.successHeading}</h2>
        <p className="font-body text-[14px] text-[#596155]">{COPY.business.successBody}</p>
      </div>
    );
  }

  const tierCls = (active: boolean) =>
    `flex-1 border rounded-[8px] px-4 py-3 text-left transition-colors cursor-pointer ${
      active ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white hover:border-[#b7a78c]"
    }`;
  const tierError = form.errors.fields.business_tier;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">
      <ErrorSummary {...form.summary} />

      <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest">
        {COPY.business.ownerSection}
      </p>
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
        <FormField
          label="First Name"
          {...form.field("firstname")}
          autoComplete="given-name"
          className="flex-1"
          value={values.firstname}
          onChange={(e) => set("firstname", e.target.value)}
        />
        <FormField
          label="Last Name"
          {...form.field("lastname")}
          autoComplete="family-name"
          className="flex-1"
          value={values.lastname}
          onChange={(e) => set("lastname", e.target.value)}
        />
      </div>

      <p className="font-display font-bold text-[11px] text-[#b7a78c] uppercase tracking-widest">
        {COPY.business.infoSection}
      </p>
      <FormField
        label="Business Name"
        {...form.field("name")}
        autoComplete="organization"
        value={values.name}
        onChange={(e) => set("name", e.target.value)}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
        <FormField
          label="Business Email"
          {...form.field("email")}
          type="email"
          autoComplete="email"
          className="flex-1"
          value={values.email}
          onChange={(e) => set("email", e.target.value)}
          normalize={normalizeEmail}
          onNormalize={(v) => set("email", v)}
        />
        <FormField
          label="Business Phone"
          {...form.field("phone")}
          type="tel"
          autoComplete="tel"
          placeholder="(775) 555-0142"
          className="flex-1"
          value={values.phone}
          onChange={(e) => set("phone", e.target.value)}
          normalize={normalizePhoneForDisplay}
          onNormalize={(v) => set("phone", v)}
        />
      </div>

      <FormField
        label={COPY.business.descriptionLabel}
        {...form.field("description")}
        as="textarea"
        value={values.description}
        onChange={(e) => set("description", e.target.value)}
      />

      <FormField
        label="Street Address"
        {...form.field("address")}
        autoComplete="street-address"
        value={values.address}
        onChange={(e) => set("address", e.target.value)}
      />

      <div className="flex gap-3">
        <FormField
          label="City"
          {...form.field("city")}
          autoComplete="address-level2"
          className="flex-1"
          value={values.city}
          onChange={(e) => set("city", e.target.value)}
        />
        <FormField
          label="State"
          {...form.field("state")}
          autoComplete="address-level1"
          placeholder="NV"
          className="flex-1"
          value={values.state}
          onChange={(e) => set("state", e.target.value)}
          normalize={normalizeState}
          onNormalize={(v) => set("state", v)}
        />
        <FormField
          label="Zip"
          {...form.field("zip")}
          autoComplete="postal-code"
          inputMode="numeric"
          className="flex-1"
          value={values.zip}
          onChange={(e) => set("zip", e.target.value)}
          normalize={normalizeZip}
          onNormalize={(v) => set("zip", v)}
        />
      </div>

      <div
        id="businessTier"
        role="group"
        aria-labelledby="businessTier-label"
        aria-describedby={tierError ? "businessTier-error" : undefined}
        tabIndex={-1}
        className="flex flex-col gap-2 outline-none"
      >
        <p id="businessTier-label" className={labelCls}>
          {COPY.business.planLabel}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            aria-pressed={values.business_tier === "basic"}
            onClick={() => set("business_tier", "basic")}
            className={tierCls(values.business_tier === "basic")}
          >
            <p className="font-display font-bold text-[14px] text-[#423926]">{COPY.business.basicTier}</p>
            <p className="font-body text-[12px] text-[#596155] mt-1">{COPY.business.basicPrice}</p>
          </button>
          <button
            type="button"
            aria-pressed={values.business_tier === "premium"}
            onClick={() => set("business_tier", "premium")}
            className={tierCls(values.business_tier === "premium")}
          >
            <p className="font-display font-bold text-[14px] text-[#423926]">{COPY.business.premiumTier}</p>
            <p className="font-body text-[12px] text-[#596155] mt-1">{COPY.business.premiumPrice}</p>
          </button>
        </div>
        {tierError && (
          <p id="businessTier-error" className="font-body text-[12px] text-red-600">
            {tierError}
          </p>
        )}
      </div>

      <FormField
        label={COPY.business.couponLabel}
        {...form.field("coupon_code")}
        placeholder={COPY.business.couponPlaceholder}
        value={values.coupon_code}
        onChange={(e) => set("coupon_code", e.target.value)}
      />

      <button type="submit" disabled={form.submitting} className={submitCls}>
        {form.submitting ? COPY.business.submitLoading : COPY.business.submitIdle}
      </button>
    </form>
  );
}
