"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import HoursEditor from "@/components/HoursEditor";
import { ApiError } from "@/lib/api";
import { updateMyBusinessHours } from "@/lib/business-dashboard";
import type { BusinessHours, DayKey } from "@/lib/directory";
import { DAY_KEYS, DAY_LABELS, DEFAULT_HOURS, mapFieldErrorsToDays, validateHours } from "@/lib/hours";
import { isOnlineOnly } from "@/lib/listing/location";
import { updateListing } from "@/lib/listing/owner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import Notice from "../ui/Notice";
import StepActions, { secondaryLinkCls } from "../ui/StepActions";
import SwitchRow from "../ui/SwitchRow";
import { useWizard } from "../wizard/WizardContext";

const ID_PREFIX = "hours_";

// Each day is a field, so its summary line ("Monday: …") links to the day and clears with it.
const DAY_FIELDS = Object.fromEntries(
  DAY_KEYS.map((day) => [day, { label: DAY_LABELS[day], id: `${ID_PREFIX}${day}` }]),
) as Record<DayKey, { label: string; id: string }>;

/**
 * A "Show hours on listing" switch and the shared weekly HoursEditor. With the switch off,
 * hours can stay blank and the listing drops its View Hours button. Online-only businesses
 * start with it off, since opening hours rarely apply to them.
 */
export default function HoursStep() {
  const { listing, token, backHref, finish } = useWizard();
  const onlineOnly = isOnlineOnly(listing.location_types);
  const [showHours, setShowHours] = useState(listing.show_hours && !(onlineOnly && !listing.hours));
  const [hours, setHours] = useState<BusinessHours>(listing.hours ?? DEFAULT_HOURS);
  const [dayErrors, setDayErrors] = useState<Partial<Record<DayKey, string>>>({});
  const form = useFormSubmit({ fields: DAY_FIELDS });

  // A day's problem clears once its row is changed, as a text box's does when edited.
  function changeHours(next: BusinessHours) {
    const changed = DAY_KEYS.filter((day) => next[day] !== hours[day] && dayErrors[day]);
    if (changed.length > 0) {
      setDayErrors((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([day]) => !changed.includes(day as DayKey))),
      );
      for (const day of changed) form.clearFieldError(day);
    }
    setHours(next);
  }

  // Most shops keep the same hours all week: set one day, then copy it to the others.
  const firstOpen = DAY_KEYS.find((day) => !hours[day]?.closed);
  function copyFirstDay() {
    if (!firstOpen) return;
    const { open, close } = hours[firstOpen];
    changeHours(
      Object.fromEntries(
        DAY_KEYS.map((day) => [day, hours[day]?.closed ? hours[day] : { ...hours[day], open, close }]),
      ) as BusinessHours,
    );
  }

  const submit = form.handleSubmit(async () => {
    if (showHours) {
      const problems = validateHours(hours);
      setDayErrors(problems);
      // Keyed by day for the rows; the summary lists them with the day's name.
      if (Object.keys(problems).length > 0) throw ApiError.validation(problems);
      try {
        await updateMyBusinessHours(token, listing.slug, hours);
      } catch (err) {
        if (err instanceof ApiError) setDayErrors(mapFieldErrorsToDays(err.fields));
        throw err;
      }
    }
    if (showHours !== listing.show_hours) await updateListing(token, listing.slug, { show_hours: showHours });
    await finish();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {onlineOnly && <Notice>Online only? You can leave hours off.</Notice>}
      <SwitchRow label="Show hours on listing" checked={showHours} onChange={setShowHours} />
      {showHours ? (
        <>
          <HoursEditor value={hours} onChange={changeHours} errors={dayErrors} idPrefix={ID_PREFIX} />
          {firstOpen && (
            <button type="button" onClick={copyFirstDay} className={`${secondaryLinkCls} self-start text-left`}>
              Use {DAY_LABELS[firstOpen]}&apos;s hours for every open day
            </button>
          )}
        </>
      ) : (
        <Notice role="status">
          Your listing won&apos;t show hours or a View Hours button. You can turn this back on anytime.
        </Notice>
      )}
      <StepActions label="Continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
