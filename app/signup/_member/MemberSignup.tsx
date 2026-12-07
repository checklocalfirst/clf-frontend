"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, accountHomeFor } from "@/lib/auth";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import { normalizeEmail, normalizeFields, normalizePhoneForDisplay } from "@/lib/normalize";
import { passwordProblem } from "@/lib/password";
import { useFormSubmit } from "@/lib/useFormSubmit";

const submitCls =
  "w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

const COPY = {
  personalToggle: "PERSONAL ACCOUNT",
  businessToggle: "BUSINESS ACCOUNT",
  passwordMismatch: "Passwords do not match.",
  personal: {
    submitIdle: "CREATE ACCOUNT",
    submitLoading: "Creating account...",
    phoneHint: "Optional. A 10-digit US number.",
  },
};

const toggleCls = (active: boolean) =>
  `px-5 py-[10px] rounded-full font-display font-bold text-[13px] transition-colors ${
    active ? "bg-[#2c4a34] text-white" : "bg-white border border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
  }`;

/**
 * /signup: the member (shopper) signup. "Business account" goes to the step-by-step
 * business signup at /signup?type=business.
 */
export default function MemberSignup({ next }: { next: string | null }) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  // Already signed in: go to the account home rather than showing the form again.
  useEffect(() => {
    if (!authLoading && user) router.replace(accountHomeFor(user.accountType));
  }, [authLoading, user, router]);

  return (
    <>
      <nav aria-label="Account type" className="flex gap-2 flex-wrap">
        <span aria-current="page" className={toggleCls(true)}>
          {COPY.personalToggle}
        </span>
        <Link href={BUSINESS_SIGNUP_HREF} className={toggleCls(false)}>
          {COPY.businessToggle}
        </Link>
      </nav>
      <PersonalSignupForm next={next} />
    </>
  );
}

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

    // The API's rule, checked first so the message lands on the field (lib/password.ts).
    const problem = passwordProblem(password);
    if (problem) throw ApiError.validation({ password: problem });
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
