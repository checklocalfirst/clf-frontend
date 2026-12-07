"use client";

import { useState } from "react";
import { useToken } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import { getMe, updateMe, type UserProfile } from "@/lib/users";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { formatPhone, normalizeFields, normalizePhoneForDisplay } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";

export default function AccountProfilePage() {
  const token = useToken();
  const { data: user, loading, error, setData } = useApiResource<UserProfile>((t) => getMe(t));
  const toast = useToast();
  const form = useFormSubmit({
    fields: { first_name: "First name", last_name: "Last name", phone: "Phone" },
  });

  // Email isn't edited here (it's the sign-in address), so it isn't sent either.
  const [values, setValues] = useState({ first_name: "", last_name: "", phone: "" });

  // Reset the editable form whenever a freshly-fetched user comes in, adjusted
  // during render instead of in an effect so it lands in the same commit.
  const [prevUser, setPrevUser] = useState(user);
  if (user !== prevUser) {
    setPrevUser(user);
    if (user) {
      setValues({
        first_name: user.first_name ?? "",
        last_name: user.last_name ?? "",
        phone: user.phone ? formatPhone(user.phone) : "",
      });
    }
  }

  const handleSubmit = form.handleSubmit(async () => {
    if (!token) return;
    // A blank phone is sent as "", which clears it (leaving it out kept the old number).
    const { values: payload, fields } = normalizeFields(values, {
      phone: { rule: "phone", optional: true, clearWhenBlank: true },
    });
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    const updated = await updateMe(token, payload);
    setData(updated);
    toast.success("Profile updated.");
  });

  if (loading) {
    return <p className="font-body text-[14px] text-[#596155]">Loading your profile…</p>;
  }

  if (error) {
    return <p className="font-body text-[14px] text-red-600">{error}</p>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-[520px]">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">Profile</h2>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8"
      >
        <ErrorSummary {...form.summary} />
        <div className="flex flex-col gap-4 sm:flex-row">
          <FormField
            label="First Name"
            {...form.field("first_name")}
            value={values.first_name}
            onChange={(e) => setValues((v) => ({ ...v, first_name: e.target.value }))}
            className="flex-1"
          />
          <FormField
            label="Last Name"
            {...form.field("last_name")}
            value={values.last_name}
            onChange={(e) => setValues((v) => ({ ...v, last_name: e.target.value }))}
            className="flex-1"
          />
        </div>
        <FormField
          label="Phone"
          {...form.field("phone")}
          type="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
          normalize={normalizePhoneForDisplay}
          onNormalize={(phone) => setValues((v) => ({ ...v, phone }))}
          hint="Optional. A 10-digit US number, like (775) 555-0142."
        />
        <button
          type="submit"
          disabled={form.submitting}
          className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {form.submitting ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
