"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useToken } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { addTimeOff, removeTimeOff, type MyHours } from "@/lib/team/appointments";
import { formatDay, todayInReno } from "@/lib/team/socialPlanner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { usePress } from "../home/act";
import { linkClass, primaryButton } from "../social/shared";

const EMPTY = { from: "", to: "", start: "", end: "" };

/** Days, or part of a day, when owners can't book you. */
export default function MyDaysOff({ days, reload }: { days: MyHours["time_off"]; reload: () => void }) {
  const token = useToken();
  const toast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [stillBooked, setStillBooked] = useState(0);
  const form = useFormSubmit({ fields: { from: "First day off", to: "Last day off", start: "From", end: "Until" }, idPrefix: "off-" });
  const { busy, press } = usePress(async (action, done) => {
    await action(token ?? "");
    if (done) toast.success(done);
    reload();
  });
  const field = (name: keyof typeof EMPTY) => ({ ...form.field(name), value: values[name], onChange: (e: { target: { value: string } }) => setValues((old) => ({ ...old, [name]: e.target.value })) });

  return (
    <div className="flex flex-col gap-6 max-w-[620px]">
      <form
        noValidate
        className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4"
        onSubmit={form.handleSubmit(async () => {
          const { still_booked } = await addTimeOff(token ?? "", values);
          setStillBooked(still_booked);
          setValues(EMPTY);
          toast.success("Added. Owners can't book you then.");
          reload();
        })}
      >
        <h3 className="font-display font-bold text-[18px] text-[#423926]">Add time off</h3>
        <ErrorSummary {...form.summary} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="First day off" {...field("from")} type="date" min={todayInReno()} />
          <FormField label="Last day off" {...field("to")} type="date" min={values.from || todayInReno()} hint="Leave empty for one day." />
          <FormField label="From" {...field("start")} type="time" hint="Leave both empty for the whole day." />
          <FormField label="Until" {...field("end")} type="time" />
        </div>
        <button type="submit" disabled={form.submitting} className={`${primaryButton} self-start`}>
          {form.submitting ? "Adding…" : "Add time off"}
        </button>
        {stillBooked > 0 && (
          <p role="status" className="bg-[#faf6e9] border border-[#e6dcc0] rounded-[8px] px-3 py-2 font-body text-[14px] text-[#423926]">
            You still have {stillBooked === 1 ? "a visit" : `${stillBooked} visits`} booked in that time. Open This week to move or cancel {stillBooked === 1 ? "it" : "them"}.
          </p>
        )}
      </form>
      <section aria-labelledby="off-list" className="flex flex-col gap-2">
        <h3 id="off-list" className="font-display font-bold text-[18px] text-[#423926]">
          Coming up
        </h3>
        {days.length === 0 && <p className="font-body text-[14px] text-[#596155]">No days off added.</p>}
        <ul className="flex flex-col gap-2">
          {days.map((entry) => {
            const label = `${formatDay(entry.day)}${entry.start && entry.end ? `, ${formatTime12h(entry.start)} to ${formatTime12h(entry.end)}` : ""}`;
            return (
              <li key={entry.id} className="flex items-center justify-between gap-4 bg-white border border-[#dbe0d9] rounded-[10px] px-4 py-3 font-body text-[14px] text-[#423926]">
                {label}
                <button type="button" disabled={busy} aria-label={`Remove ${label}`} onClick={() => press((key) => removeTimeOff(key, entry.id))} className={`${linkClass} cursor-pointer`}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
