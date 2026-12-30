"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { saveMyHours, type MyHours, type WeeklyHours } from "@/lib/team/appointments";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { primaryButton } from "../social/shared";

/** Monday first, by the API's weekday number. */
const DAYS = [["1", "Monday"], ["2", "Tuesday"], ["3", "Wednesday"], ["4", "Thursday"], ["5", "Friday"], ["6", "Saturday"], ["0", "Sunday"]] as const;
const timeInput = "h-[40px] bg-white border border-[#dbe0d9] rounded-[8px] px-3 font-body text-[14px] text-[#423926] focus:border-[#2c4a34] outline-none";

/** Your usual week. Owners can only book you inside these hours. */
export default function MyHoursForm({ saved, onSaved }: { saved: MyHours; onSaved: (hours: MyHours) => void }) {
  const token = useToken();
  const toast = useToast();
  const [weekly, setWeekly] = useState<WeeklyHours>(saved.weekly);
  const [doesSetup, setDoesSetup] = useState(saved.does_setup);
  const [zoom, setZoom] = useState(saved.zoom_url ?? "");
  const form = useFormSubmit({ fields: { zoom_url: "Your Zoom link" }, idPrefix: "hours-" });

  const setDay = (day: string, hours: { start: string; end: string } | undefined) =>
    setWeekly((old) => {
      const next = { ...old };
      if (hours) next[day] = hours;
      else delete next[day];
      return next;
    });

  return (
    <form
      noValidate
      className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-6 max-w-[620px]"
      onSubmit={form.handleSubmit(async () => {
        const wrong = DAYS.filter(([day]) => weekly[day] && !(weekly[day].start && weekly[day].start < weekly[day].end));
        if (wrong.length > 0) throw ApiError.validation(Object.fromEntries(wrong.map(([day, name]) => [`weekly.${day}`, `${name}: set a start time and a later end time.`])));
        onSaved(await saveMyHours(token ?? "", { weekly, does_setup: doesSetup, zoom_url: zoom.trim() || null }));
        toast.success(Object.keys(weekly).length > 0 ? "Saved. Owners can book you in these hours." : "Saved. Owners can't book you until you add a day.");
      })}
    >
      <ErrorSummary {...form.summary} />
      <fieldset className="flex flex-col gap-3">
        <legend className="font-display font-bold text-[18px] text-[#423926] mb-1">When can owners book you?</legend>
        <p className="font-body text-[14px] text-[#596155]">Tick the days you can take visits. You always get at least a day&apos;s notice.</p>
        {DAYS.map(([day, name]) => {
          const hours = weekly[day];
          return (
            <div key={day} className="flex flex-wrap items-center gap-3 min-h-[40px]">
              <label className="flex items-center gap-3 w-[130px] font-body text-[15px] text-[#423926] cursor-pointer">
                <input type="checkbox" checked={!!hours} onChange={(e) => setDay(day, e.target.checked ? { start: "09:00", end: "17:00" } : undefined)} className="w-5 h-5 accent-[#2c4a34]" />
                {name}
              </label>
              {hours && (
                <span className="flex items-center gap-2 font-body text-[14px] text-[#596155]">
                  <input type="time" step={1800} aria-label={`${name}, from`} value={hours.start} onChange={(e) => setDay(day, { ...hours, start: e.target.value })} className={timeInput} />
                  to
                  <input type="time" step={1800} aria-label={`${name}, until`} value={hours.end} onChange={(e) => setDay(day, { ...hours, end: e.target.value })} className={timeInput} />
                </span>
              )}
            </div>
          );
        })}
      </fieldset>
      <label className="flex items-start gap-3 font-body text-[15px] text-[#423926] cursor-pointer">
        <input type="checkbox" checked={doesSetup} onChange={(e) => setDoesSetup(e.target.checked)} className="w-5 h-5 mt-0.5 accent-[#2c4a34]" />
        <span>
          I do &ldquo;Do it all for me&rdquo; visits
          <span className="block text-[13px] text-[#596155]">Photos, their story and the whole listing. About an hour and a half.</span>
        </span>
      </label>
      <FormField
        label="Your Zoom link"
        {...form.field("zoom_url")}
        type="url"
        placeholder="https://us02web.zoom.us/j/…"
        value={zoom}
        onChange={(e) => setZoom(e.target.value)}
        hint="In Zoom, open Meetings, then Personal Room, and copy the invite link. Leave it empty if you don't do Zoom visits."
      />
      <button type="submit" disabled={form.submitting} className={`${primaryButton} self-start`}>
        {form.submitting ? "Saving…" : "Save my hours"}
      </button>
    </form>
  );
}
