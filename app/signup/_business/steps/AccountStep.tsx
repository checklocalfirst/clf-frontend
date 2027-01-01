"use client";

import Link from "next/link";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import Notice from "@/components/listing/ui/Notice";
import StepActions from "@/components/listing/ui/StepActions";
import { ApiError } from "@/lib/api";
import { normalizeEmail, normalizePhoneForDisplay } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { checkAccount, MIN_PASSWORD, type JoinValues, type Taken } from "../flow";

const FIELDS = {
  first_name: { label: "First name", id: "join_first_name" },
  last_name: { label: "Last name", id: "join_last_name" },
  email: { label: "Email", id: "join_email" },
  phone: { label: "Mobile phone", id: "join_phone" },
  password: { label: "Password", id: "join_password" },
};

/** Where "Log in instead" goes: back here afterwards, which opens the plan step until they've paid. */
const LOGIN_HREF = `/login?next=${encodeURIComponent("/signup?type=business")}`;

/** A ✓ line under a field once its value is valid, showing exactly what will be saved. */
function confirmation(raw: string, normalize: typeof normalizeEmail, say: (v: string) => string): string | undefined {
  if (!raw.trim()) return undefined;
  const result = normalize(raw);
  return result.ok ? `✓ ${say(result.value)}` : undefined;
}

/**
 * Name, email, mobile and password. Nothing is sent yet: the account is created with the
 * business at the end of the next step, so it's checked here and moves on.
 */
export default function AccountStep({
  values,
  onChange,
  taken,
  retypePassword,
  onContinue,
}: {
  values: JoinValues;
  onChange: (patch: Partial<JoinValues>) => void;
  /** The email or phone the last signup attempt refused, if it did. */
  taken: Taken | null;
  /** The details came back from a draft without the password. */
  retypePassword: boolean;
  onContinue: () => void;
}) {
  const form = useFormSubmit({ fields: FIELDS });
  // A taken email or phone, or a stolen password, is marked on its field until it's changed.
  const takenError = (field: Taken["field"]) => form.field(field).error ?? (taken?.field === field ? taken.message : undefined);

  const submit = form.handleSubmit(async () => {
    const fields = checkAccount(values);
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    onContinue();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />

      {retypePassword && !values.password && (
        <Notice tone="info" role="status">
          We kept your details, but never your password. Please enter it again below.
        </Notice>
      )}

      {taken?.field === "email" && taken.by === "account" && (
        <Notice tone="warning" role="alert">
          <p className="font-semibold">There&apos;s already an account with this email.</p>
          <p>
            <Link href={LOGIN_HREF} className="underline font-semibold">
              Log in instead
            </Link>{" "}
            or{" "}
            <Link href="/forgot-password" className="underline font-semibold">
              reset your password
            </Link>
            . To list a new business, use a different email.
          </p>
        </Notice>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
        <FormField
          label="First name"
          {...form.field("first_name")}
          className="flex-1"
          autoComplete="given-name"
          value={values.first_name}
          onChange={(e) => onChange({ first_name: e.target.value })}
        />
        <FormField
          label="Last name"
          {...form.field("last_name")}
          className="flex-1"
          autoComplete="family-name"
          value={values.last_name}
          onChange={(e) => onChange({ last_name: e.target.value })}
        />
      </div>
      <div className="flex flex-col sm:flex-row gap-4">
        <FormField
          label="Email"
          {...form.field("email")}
          className="flex-1"
          error={takenError("email")}
          type="email"
          autoComplete="email"
          hint={confirmation(values.email, normalizeEmail, (v) => `You'll sign in with ${v}`)}
          value={values.email}
          onChange={(e) => onChange({ email: e.target.value })}
          normalize={normalizeEmail}
          onNormalize={(email) => onChange({ email })}
        />
        <FormField
          label="Mobile phone"
          {...form.field("phone")}
          className="flex-1"
          error={takenError("phone")}
          type="tel"
          autoComplete="tel"
          placeholder="(775) 555-0142"
          hint={confirmation(values.phone, normalizePhoneForDisplay, (v) => `Saves as ${v}`)}
          value={values.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          normalize={normalizePhoneForDisplay}
          onNormalize={(phone) => onChange({ phone })}
        />
      </div>
      <FormField
        label="Create a password"
        {...form.field("password")}
        error={takenError("password")}
        type="password"
        autoComplete="new-password"
        placeholder={`${MIN_PASSWORD} or more characters`}
        value={values.password}
        onChange={(e) => onChange({ password: e.target.value })}
      />

      <StepActions label="Continue" />
    </form>
  );
}
