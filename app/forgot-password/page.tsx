"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import Footer from "@/components/Footer";
import FormField from "@/components/FormField";
import Header from "@/components/Header";
import { requestPasswordReset, takeEmailForNewLink } from "@/app/reset-password/password";
import { ApiError } from "@/lib/api";
import { normalizeEmail } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";

const submitCls =
  "w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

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
    <>
      <Header />
      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center py-8 px-4 md:py-14">
        <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-6 w-full max-w-[480px]">
          {sentTo === null ? (
            <>
              <div className="flex flex-col items-center gap-3 text-center">
                <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none">Forgot your password?</h1>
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
              <h1 className="font-display font-bold text-[28px] text-[#423926]">Check your email</h1>
              {/* Same answer whether or not the account exists, so this can't reveal who has one. */}
              <p className="font-body text-[14px] text-[#596155]">
                If there&apos;s an account for {sentTo}, we&apos;ve sent it a link and a code to reset the password.
              </p>
              <Link href="/reset-password" className={`${submitCls} text-center`}>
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
        </div>
      </main>
      <Footer />
    </>
  );
}
