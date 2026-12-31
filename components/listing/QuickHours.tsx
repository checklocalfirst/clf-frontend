"use client";

import FormField from "@/components/FormField";
import HoursEditor from "@/components/HoursEditor";
import type { DayKey } from "@/lib/directory";
import { DAY_KEYS, DAY_LABELS } from "@/lib/hours";
import { isOpenDay, setUsualTimes, toggleDay, type QuickHoursValue } from "@/lib/listing/quickHours";
import ChipGroup from "./ui/ChipGroup";
import SwitchRow from "./ui/SwitchRow";

// Monday first: people think of their week that way when they pick days.
const DAYS: readonly DayKey[] = [...DAY_KEYS.slice(1), DAY_KEYS[0]];

/** "When are you open?" in signup: the hours once, then the days. Each day can be set on its own too. */
export default function QuickHours({
  value,
  onChange,
  field,
}: {
  value: QuickHoursValue;
  onChange: (next: QuickHoursValue) => void;
  /** useFormSubmit's `field("hours")`. */
  field: { id: string; error?: string; onInput?: () => void };
}) {
  const change = (next: QuickHoursValue) => {
    field.onInput?.();
    onChange(next);
  };
  return (
    <section aria-labelledby={`${field.id}-heading`} className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
      <div className="flex flex-col gap-1">
        <h2 id={`${field.id}-heading`} className="font-display font-bold text-[16px] text-[#423926]">
          When are you open?
        </h2>
        {!value.none && (
          <p className="font-body text-[13px] text-[#596155]">Set your hours once, then tap the days you&apos;re open.</p>
        )}
      </div>
      {!value.none && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Open"
              id={`${field.id}_open`}
              type="time"
              value={value.open}
              onChange={(e) => change(setUsualTimes(value, { open: e.target.value }))}
            />
            <FormField
              label="Close"
              id={`${field.id}_close`}
              type="time"
              value={value.close}
              onChange={(e) => change(setUsualTimes(value, { close: e.target.value }))}
            />
          </div>
          <ChipGroup
            id={field.id}
            error={field.error}
            label="Days you're open"
            oneRow
            options={DAYS.map((day) => ({ value: day, label: DAY_LABELS[day] }))}
            selected={DAYS.filter((day) => isOpenDay(value, day))}
            onToggle={(day) => change(toggleDay(value, day))}
          />
          {/* Always here, so an owner with a short Sunday sees straight away that it's possible. */}
          <details className="group rounded-[10px] border border-[#c3cabf] bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="flex flex-col gap-1">
                <span className="font-body font-semibold text-[13px] text-[#2c4a34]">Different hours on some days?</span>
                <span className="font-body text-[12px] text-[#596155]">Like a shorter Sunday. Tap here to set each day.</span>
              </span>
              <span aria-hidden="true" className="text-[#2c4a34] transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="border-t border-[#dbe0d9] px-4 py-4">
              <HoursEditor
                value={value.week}
                onChange={(week) => change({ ...value, week })}
                days={DAYS}
                usual={{ open: value.open, close: value.close }}
              />
            </div>
          </details>
        </>
      )}
      <SwitchRow
        label="I don't keep set hours"
        detail="Your listing won't show any."
        checked={value.none}
        onChange={(none) => change({ ...value, none })}
      />
    </section>
  );
}
