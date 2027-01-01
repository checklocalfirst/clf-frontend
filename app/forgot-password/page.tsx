"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthPage, { authHeadingCls, submitCls } from "@/components/AuthPage";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { requestPasswordReset, takeEmailForNewLink } from "@/app/reset-password/password";
import { ApiError } from "@/lib/api";
import { normalizeEmail } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";

/** /forgot-password: emails a reset link and code (POST /auth/password/forgot). */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useFormSubmit({ fields: { email: { label: "Email", id: "forgot_email" } } });

  // Sent here from an expired code or an old email's link: start with that email.
  useEffect(() => {
    const handedOver = takeEmailForNewLink();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is client-only; reading it during render would cause a hydration mismatch
    if (handedOver) setEmail((typed) => typed || handedOver);
  }, []);

  const submit = form.handleSubmit(async () => {
    const normalized = normalizeEmail(email);
    if (!normalized.ok) {
      throw ApiError.validation({ email: email.trim() ? normalized.error : "Enter the email address you sign in with." });
    }
    await requestPasswordReset(normalized.value);
    setSentTo(normalized.value);
  });

  return (
    <AuthPage>
          {sentTo === null ? (
            <>
              <div className="flex flex-col items-center gap-3 text-center">
                <h1 className={authHeadingCls}>Forgot Your Password?</h1>
                <p className="font-body text-[14px] text-[#596155]">
                  Enter your email and we&apos;ll send you a link and a code to reset it.
                </p>
              </div>
              <form onSubmit={submit} className="flex flex-col gap-5 w-full" noValidate>
                <ErrorSummary {...form.summary} />
                <FormField
                  label="Email"
                  {...form.field("email")}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  normalize={normalizeEmail}
                  onNormalize={setEmail}
                />
                <button type="submit" disabled={form.submitting} className={submitCls}>
                  {form.submitting ? "Sending…" : "Send reset link"}
                </button>
              </form>
              <p className="font-body text-[13px] text-[#596155] text-center">
                Remembered it?{" "}
                <Link href="/login" className="text-[#2c4a34] underline">
                  Log in
                </Link>
              </p>
            </>
          ) : (
            <div role="status" className="flex flex-col items-center gap-4 text-center py-4">
              <h1 className={authHeadingCls}>Check Your Email</h1>
              {/* Same answer whether or not the account exists, so this can't reveal who has one. */}
              <p className="font-body text-[14px] text-[#596155]">
                If there&apos;s an account for {sentTo}, we&apos;ve sent it a link and a code to reset the password.
              </p>
              <Link href="/reset-password" className={submitCls}>
                Enter the code
              </Link>
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="font-body text-[13px] text-[#2c4a34] underline cursor-pointer"
              >
                Use a different email
              </button>
            </div>
          )}
    </AuthPage>
  );
}
