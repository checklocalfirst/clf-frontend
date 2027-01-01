"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import Notice from "@/components/listing/ui/Notice";
import BotTrap from "@/components/BotTrap";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, accountHomeFor } from "@/lib/auth";
import { businessSignupHref } from "@/lib/join-now";
import { normalizeEmail, normalizeFields, normalizePhoneForDisplay } from "@/lib/normalize";
import { prepareBotCheck, withBotCheck } from "@/lib/botCheck";
import { passwordProblem } from "@/lib/password";
import { loginHref } from "@/lib/safeRedirect";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { MIN_PASSWORD } from "../_business/flow";

const submitCls =
  "w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

// Field messages are the API's own words (api/modules/auth/auth.schemas.ts), so a check
// here and the same check on the server read the same.
export const SIGNUP_MESSAGES = {
  firstname: "Enter your first name.",
  lastname: "Enter your last name.",
  email: "Enter your email address.",
  password: `Use at least ${MIN_PASSWORD} characters for your password.`,
  confirmPassword: "Enter your password again.",
  passwordMismatch: "Passwords do not match.",
} as const;

const COPY = {
  personalToggle: "PERSONAL ACCOUNT",
  businessToggle: "BUSINESS ACCOUNT",
  personal: {
    submitIdle: "CREATE ACCOUNT",
    submitLoading: "Creating account...",
    phoneHint: "Optional. A 10-digit US number.",
    passwordHint: `${MIN_PASSWORD} or more characters.`,
  },
  emailTaken: "There's already an account with this email.",
  logInInstead: "Log in instead",
  resetPassword: "reset your password",
};

export interface MemberSignupValues {
  firstname: string;
  lastname: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

/**
 * Every problem with the form at once, keyed by the API's field names, plus the body to
 * send when there are none. (It used to stop at "Passwords do not match." and only then
 * report the rest.)
 */
export function checkMemberSignup(input: MemberSignupValues): {
  body: Omit<MemberSignupValues, "confirmPassword">;
  fields: Record<string, string>;
} {
  const { confirmPassword, ...rest } = input;
  // Phone is optional: left out when blank (the API rejects ""), else the 10 digits it stores.
  const { values: body, fields } = normalizeFields(rest, { email: "email", phone: { rule: "phone", optional: true } });
  if (!rest.firstname.trim()) fields.firstname = SIGNUP_MESSAGES.firstname;
  if (!rest.lastname.trim()) fields.lastname = SIGNUP_MESSAGES.lastname;
  if (!rest.email.trim()) fields.email = SIGNUP_MESSAGES.email;
  // The API's rule (lib/password.ts): 8 or more characters, at most 72 bytes.
  const passwordIssue = passwordProblem(rest.password);
  if (passwordIssue) fields.password = passwordIssue;
  if (rest.password && !confirmPassword) fields.confirmPassword = SIGNUP_MESSAGES.confirmPassword;
  else if (confirmPassword !== rest.password) fields.confirmPassword = SIGNUP_MESSAGES.passwordMismatch;
  return { body, fields };
}

const toggleCls = (active: boolean) =>
  `px-5 py-[10px] rounded-full font-display font-bold text-[13px] transition-colors ${
    active ? "bg-[#2c4a34] text-white" : "bg-white border border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
  }`;

/**
 * /signup: the member (shopper) signup. "Business account" goes to the step-by-step
 * business signup at /signup?type=business. `next` (already checked to be a path on this
 * site) is where to return after logging in, e.g. the listing whose Save button sent them;
 * every link away from here keeps it.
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
        <Link href={businessSignupHref(next)} className={toggleCls(false)}>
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
  // The last attempt found an account with this email: offer to log in (keeping `next`).
  const [emailTaken, setEmailTaken] = useState(false);
  const takenRef = useRef<HTMLDivElement>(null);

  useEffect(() => void prepareBotCheck(), []);

  useEffect(() => {
    if (!emailTaken) return;
    takenRef.current?.focus();
    takenRef.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [emailTaken]);

  const handleSubmit = form.handleSubmit(async (e) => {
    const formElement = e.currentTarget;
    const fd = new FormData(formElement);
    const text = (name: string) => String(fd.get(name) ?? "");
    setEmailTaken(false);

    const { body, fields } = checkMemberSignup({
      firstname: text("firstName"),
      lastname: text("lastName"),
      email: text("email"),
      phone: text("phone"),
      password: text("password"),
      confirmPassword: text("confirmPassword"),
    });
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);

    try {
      await apiFetch("/auth/signup/user", { method: "POST", body: JSON.stringify(await withBotCheck(body, formElement)) });
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") {
        setEmailTaken(true);
        return;
      }
      throw err;
    }
    router.push(next ? `/login?registered=1&next=${encodeURIComponent(next)}` : "/login?registered=1");
  });

  const emailField = form.field("email");

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full" noValidate>
      <ErrorSummary {...form.summary} />

      <div className="flex flex-col gap-4 sm:flex-row sm:gap-4">
        <FormField label="First Name" {...form.field("firstname")} autoComplete="given-name" className="flex-1" />
        <FormField label="Last Name" {...form.field("lastname")} autoComplete="family-name" className="flex-1" />
      </div>
      <FormField
        label="Email"
        {...emailField}
        onInput={() => {
          emailField.onInput();
          setEmailTaken(false);
        }}
        type="email"
        autoComplete="email"
        normalize={normalizeEmail}
      />
      {emailTaken && (
        <div ref={takenRef} tabIndex={-1} className="outline-none">
          <Notice tone="warning" role="alert">
            <p className="font-semibold">{COPY.emailTaken}</p>
            <p>
              <Link href={loginHref({ next })} className="underline font-semibold">
                {COPY.logInInstead}
              </Link>{" "}
              or{" "}
              <Link href="/forgot-password" className="underline font-semibold">
                {COPY.resetPassword}
              </Link>
              .
            </p>
          </Notice>
        </div>
      )}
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
          hint={COPY.personal.passwordHint}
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
      <BotTrap />
      <button type="submit" disabled={form.submitting} className={submitCls}>
        {form.submitting ? COPY.personal.submitLoading : COPY.personal.submitIdle}
      </button>
    </form>
  );
}
