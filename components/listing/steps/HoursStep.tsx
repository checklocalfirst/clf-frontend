"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import HoursEditor from "@/components/HoursEditor";
import { ApiError } from "@/lib/api";
import { updateMyBusinessHours } from "@/lib/business-dashboard";
import type { BusinessHours, DayKey } from "@/lib/directory";
import { DEFAULT_HOURS, DAY_LABELS, mapFieldErrorsToDays, validateHours } from "@/lib/hours";
import { isOnlineOnly } from "@/lib/listing/location";
import { updateListing } from "@/lib/listing/owner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import Notice from "../ui/Notice";
import StepActions from "../ui/StepActions";
import SwitchRow from "../ui/SwitchRow";
import { useWizard } from "../wizard/WizardContext";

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
  const form = useFormSubmit();

  const submit = form.handleSubmit(async () => {
    if (showHours) {
      const problems = validateHours(hours);
      setDayErrors(problems);
      if (Object.keys(problems).length > 0) {
        // Keyed by day for the rows; the summary lists them with the day's name.
        throw ApiError.validation(
          Object.fromEntries(Object.entries(problems).map(([day, msg]) => [day, `${DAY_LABELS[day as DayKey]}: ${msg}`]))
        );
      }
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
        <HoursEditor value={hours} onChange={setHours} errors={dayErrors} />
      ) : (
        <Notice role="status">
          Your listing won&apos;t show hours or a View Hours button. You can turn this back on anytime.
        </Notice>
      )}
      <StepActions label="Continue" busy={form.submitting} backHref={backHref} />
    </form>
  );
}
