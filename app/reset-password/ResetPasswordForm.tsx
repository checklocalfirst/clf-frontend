"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { accountHomeFor } from "@/lib/auth";
import { normalizeEmail } from "@/lib/normalize";
import { MIN_PASSWORD, passwordProblem } from "@/lib/password";
import { sessionFromAuthResponse, writeSession } from "@/lib/session";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { rememberEmailForNewLink, resetPassword, type ResetProof } from "./password";

export { MIN_PASSWORD };

const FIELDS = {
  email: { label: "Email", id: "reset_email" },
  code: { label: "Code from the email", id: "reset_code" },
  password: { label: "New password", id: "reset_password" },
  confirm: { label: "Confirm new password", id: "reset_confirm" },
};

const submitCls =
  "w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

/**
 * The new-password form. With a link from the email (`tokenHash`) it asks only for the new
 * password; without one, for the email address and the code from that email as well.
 *
 * Nothing is verified until the person presses the button. Email security scanners open
 * links to check them, and a link verified on load would be used up before its owner
 * ever saw this page.
 */
export default function ResetPasswordForm({ tokenHash }: { tokenHash: string | null }) {
  const router = useRouter();
  const [values, setValues] = useState({ email: "", code: "", password: "", confirm: "" });
  /** The link or code can't be used any more (expired, used, or too many wrong codes). */
  const [needsNewCode, setNeedsNewCode] = useState(false);
  const form = useFormSubmit({ fields: FIELDS });

  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  const submit = form.handleSubmit(async () => {
    setNeedsNewCode(false);
    const fields: Record<string, string> = {};
    let proof: ResetProof;
    if (tokenHash) {
      proof = { token_hash: tokenHash };
    } else {
      const email = normalizeEmail(values.email);
      if (!email.ok) fields.email = values.email.trim() ? email.error : "Enter the email address you use to sign in.";
      if (!values.code.trim()) fields.code = "Enter the code from the email.";
      proof = { email: email.ok ? email.value : "", code: values.code.replace(/\s/g, "") };
    }
    // Checked here because the API uses up the link or code before it saves the password.
    const problem = passwordProblem(values.password);
    if (problem) fields.password = problem;
    else if (values.password !== values.confirm) fields.confirm = "The passwords don't match.";
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);

    let session;
    try {
      session = sessionFromAuthResponse(await resetPassword(values.password, proof));
    } catch (err) {
      if (err instanceof ApiError && err.code === "TOKEN_INVALID") {
        setNeedsNewCode(true);
        // With a code, point at the code box; a link has nothing to fix on this page.
        if (!tokenHash && !err.hasFieldErrors) throw ApiError.validation({ code: err.message }, err.message);
      }
      // Too many wrong codes for this email: only a new code helps (the API says so on the code box).
      if (err instanceof ApiError && err.status === 429 && err.hasFieldErrors) setNeedsNewCode(true);
      throw err;
    }
    if (!session) throw new ApiError(500, ERROR_MESSAGES.generic);
    // The API signs them in, so there's no second trip through the login page.
    writeSession(session);
    router.replace(accountHomeFor(session.accountType));
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 w-full" noValidate>
      <ErrorSummary {...form.summary} />
      {needsNewCode && (
        <p className="font-body text-[13px] text-[#423926]">
          <Link
            href="/forgot-password"
            // The forgot-password page starts with the email typed here (never in the URL).
            onClick={() => rememberEmailForNewLink(values.email)}
            className="text-[#2c4a34] underline font-semibold"
          >
            Send me a new link and code
          </Link>
        </p>
      )}

      {!tokenHash && (
        <>
          <FormField
            label="Email"
            {...form.field("email")}
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={(e) => set("email")(e.target.value)}
            normalize={normalizeEmail}
            onNormalize={set("email")}
          />
          <FormField
            label="Code from the email"
            {...form.field("code")}
            inputMode="numeric"
            autoComplete="one-time-code"
            value={values.code}
            onChange={(e) => set("code")(e.target.value)}
          />
        </>
      )}
      <FormField
        label="New password"
        {...form.field("password")}
        type="password"
        autoComplete="new-password"
        hint={`${MIN_PASSWORD} or more characters.`}
        value={values.password}
        onChange={(e) => set("password")(e.target.value)}
      />
      <FormField
        label="Confirm new password"
        {...form.field("confirm")}
        type="password"
        autoComplete="new-password"
        value={values.confirm}
        onChange={(e) => set("confirm")(e.target.value)}
      />
      <button type="submit" disabled={form.submitting} className={submitCls}>
        {form.submitting ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
