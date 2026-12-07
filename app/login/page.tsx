"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ErrorSummary from "@/components/ErrorSummary";
import Footer from "@/components/Footer";
import FormField from "@/components/FormField";
import Header from "@/components/Header";
import { useAuth, accountHomeFor, type AuthUser } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { memberSignupHref } from "@/lib/join-now";
import { normalizeEmail } from "@/lib/normalize";
import { safeNextPath } from "@/lib/safeRedirect";
import { useFormSubmit } from "@/lib/useFormSubmit";

const COPY = {
  heading: "LOG IN",
  subheading: "Welcome back to Check Local First.",
  registeredMessage: "Account created! Log in below.",
  expiredMessage: "Your session expired — log back in to continue.",
  emailLabel: "Email",
  passwordLabel: "Password",
  forgotPassword: "Forgot password?",
  submitIdle: "LOG IN",
  submitLoading: "Logging in...",
  noAccountPrompt: "Don't have an account?",
  signUpLink: "Sign up",
  enterEmail: "Enter your email address.",
  enterPassword: "Enter your password.",
  // Never says which of the two is wrong, so it can't reveal who has an account.
  mismatch: "That email and password don't match. Try again, or reset your password.",
};

const FIELDS = {
  email: COPY.emailLabel,
  password: COPY.passwordLabel,
};

/**
 * Where to go once signed in: the page that sent them here (?next=, only ever a path on
 * this site, never another origin), else their account home. Client-only (reads the URL).
 */
function destinationFor(accountType: AuthUser["accountType"]): string {
  return safeNextPath(new URLSearchParams(window.location.search).get("next")) ?? accountHomeFor(accountType);
}

/** The API answers a wrong email or password with Supabase's wording; say it plainly. */
function loginError(error: unknown): unknown {
  return error instanceof ApiError && error.status === 401 ? new ApiError(401, COPY.mismatch, { code: error.code }) : error;
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, login } = useAuth();
  const form = useFormSubmit({ fields: FIELDS });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [justRegistered, setJustRegistered] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  // "Sign up" keeps ?next= too, so signing up instead still returns them there.
  const [signupHref, setSignupHref] = useState("/signup");

  // Already signed in: go on rather than showing the form again. This also runs right
  // after a successful login (user changes), so it must go to the same place as the submit
  // below; it used to always go to the account home, which silently replaced ?next=.
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(destinationFor(user.accountType));
    }
  }, [authLoading, user, router]);

  // Reading window.location has to happen post-mount (not during render) so the
  // server-rendered HTML and the client's first paint match before this fills in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL flags are client-only; setting them during render would cause a hydration mismatch
    setJustRegistered(params.has("registered"));
    setSessionExpired(params.has("expired"));
    setSignupHref(memberSignupHref(params.get("next")));
  }, []);

  // Checked here first, so the boxes are marked without a round trip; the API checks again.
  const submit = form.handleSubmit(async () => {
    const normalized = normalizeEmail(email);
    const fields: Partial<Record<keyof typeof FIELDS, string>> = {};
    if (!email.trim()) fields.email = COPY.enterEmail;
    else if (!normalized.ok) fields.email = normalized.error;
    if (!password) fields.password = COPY.enterPassword;
    if (!normalized.ok || !password) throw ApiError.validation(fields);

    try {
      const data = await login(normalized.value, password);
      router.push(destinationFor(data.accountType));
    } catch (err) {
      throw loginError(err);
    }
  });

  return (
    <>
      <Header />

      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center py-8 px-4 md:py-14">
        <div className="w-full max-w-[480px]">
          <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-6 w-full">

            <div className="flex flex-col items-center gap-3">
              <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none text-center">
                {COPY.heading}
              </h1>
              <p className="font-body text-[14px] text-tan-ink text-center">
                {COPY.subheading}
              </p>
            </div>

            {justRegistered && (
              <div className="bg-[#f0f5ee] border border-[#9ca889] rounded-[8px] px-4 py-3">
                <p className="font-body text-[13px] text-[#2c4a34]">
                  {COPY.registeredMessage}
                </p>
              </div>
            )}

            {sessionExpired && (
              <div className="bg-[#faf6e9] border border-[#b7a78c] rounded-[8px] px-4 py-3">
                <p className="font-body text-[13px] text-[#423926]">
                  {COPY.expiredMessage}
                </p>
              </div>
            )}

            <form onSubmit={submit} className="flex flex-col gap-6 w-full" noValidate>
              <ErrorSummary {...form.summary} />

              <FormField
                label={COPY.emailLabel}
                {...form.field("email")}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <div className="flex flex-col gap-2">
                <FormField
                  label={COPY.passwordLabel}
                  {...form.field("password")}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Link
                  href="/forgot-password"
                  className="self-end font-body text-[12px] text-tan-ink hover:text-[#2c4a34] transition-colors"
                >
                  {COPY.forgotPassword}
                </Link>
              </div>

              <button
                type="submit"
                disabled={form.submitting}
                className="w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {form.submitting ? COPY.submitLoading : COPY.submitIdle}
              </button>
            </form>

            <p className="font-body text-[13px] text-tan-ink text-center">
              {COPY.noAccountPrompt}{" "}
              <Link
                href={signupHref}
                className="text-[#2c4a34] underline hover:text-[#253022] transition-colors"
              >
                {COPY.signUpLink}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
