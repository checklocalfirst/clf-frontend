"use client";

import type { BusinessHours, DayKey } from "@/lib/directory";
import { BLANK_HOURS } from "@/lib/hours";
import HoursEditor from "./HoursEditor";

const linkButton =
  "self-start font-body text-[13px] font-semibold text-[#2c4a34] underline cursor-pointer hover:text-[#253022]";

/**
 * The weekly HoursEditor for a business whose hours may not be set yet (`hours` is null).
 * Nothing is made up: with no hours it says so and offers "Add hours", which opens a blank
 * week (BLANK_HOURS) that has to be filled in, or each day switched to Closed, before it
 * can be saved. Used on the admin business page, where a made-up week would go live.
 */
export default function OptionalHoursEditor({
  value,
  onChange,
  errors,
  removable = false,
}: {
  /** The week being edited, or null for "no hours set". */
  value: BusinessHours | null;
  /** Called with the edited week, or with null when the person backs out of adding hours. */
  onChange: (next: BusinessHours | null) => void;
  errors?: Partial<Record<DayKey, string>>;
  /** Offer "Don't add hours" to go back to none. Only while no hours are saved: the API can't clear saved hours. */
  removable?: boolean;
}) {
  if (!value) {
    return (
      <div className="flex flex-col gap-2 rounded-[8px] border border-dashed border-[#dbe0d9] bg-[#faf8f5] p-4">
        <p className="font-body text-[13px] text-[#596155]">No hours set. The listing doesn&apos;t show any hours.</p>
        <button type="button" onClick={() => onChange(BLANK_HOURS)} className={linkButton}>
          Add hours
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {removable && (
        <p className="font-body text-[12px] text-[#596155]">
          Enter each day&apos;s opening and closing time, or switch the day off for Closed.
        </p>
      )}
      <HoursEditor value={value} onChange={onChange} errors={errors} />
      {removable && (
        <button type="button" onClick={() => onChange(null)} className={linkButton}>
          Don&apos;t add hours
        </button>
      )}
    </div>
  );
}
