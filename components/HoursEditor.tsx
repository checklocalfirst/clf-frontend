"use client";

import type { BusinessHours, BusinessHoursDay, DayKey } from "@/lib/directory";
import { DAY_KEYS, DAY_LABELS } from "@/lib/hours";
import Toggle from "@/components/dashboard/Toggle";

const timeInputCls =
  "h-[38px] bg-white border border-[#dbe0d9] rounded-[8px] px-3 font-body text-[13px] text-[#423926] outline-none focus:border-[#2c4a34] transition-colors";
const timeInputErrCls =
  "h-[38px] bg-white border border-red-400 rounded-[8px] px-3 font-body text-[13px] text-[#423926] outline-none focus:border-red-500 transition-colors";

/** The two times share a phone's width evenly; from sm up they keep their natural width.
 *  The clock icon goes on a phone, where tapping the box opens the picker and it hid the "AM". */
const timeInputWidthCls = "min-w-0 flex-1 max-sm:px-2 max-sm:text-center max-sm:[&::-webkit-calendar-picker-indicator]:hidden sm:flex-none";

interface HoursEditorProps {
  value: BusinessHours;
  onChange: (next: BusinessHours) => void;
  errors?: Partial<Record<DayKey, string>>;
  /**
   * Gives each day's opening time the id `${idPrefix}${day}`, so a form's error summary can
   * link to it and focus it (a day with a problem is open, so that box is there).
   */
  idPrefix?: string;
  /** The order the days are listed in. Sunday first unless given. */
  days?: readonly DayKey[];
  /** The times a day starts with when it's switched on. 9 to 5 unless given. */
  usual?: { open: string; close: string };
}

/** 7-row weekly hours editor, shared by the business owner and admin dashboards. */
export default function HoursEditor({ value, onChange, errors, idPrefix, days = DAY_KEYS, usual }: HoursEditorProps) {
  function patchDay(day: DayKey, patch: Partial<BusinessHoursDay>) {
    onChange({ ...value, [day]: { ...value[day], ...patch } });
  }

  function toggleOpen(day: DayKey, open: boolean) {
    if (open) {
      patchDay(day, { closed: false, open: value[day]?.open ?? (usual?.open || "09:00"), close: value[day]?.close ?? (usual?.close || "17:00") });
    } else {
      patchDay(day, { closed: true, open: undefined, close: undefined });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {days.map((day) => {
        const d = value[day] ?? { closed: true };
        const error = errors?.[day];
        return (
          <div key={day} className="flex flex-col gap-1">
            {/* On a phone the times can't share a line with the day: they move below it together. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="font-body font-semibold text-[13px] text-[#423926] w-[92px] flex-shrink-0">
                {DAY_LABELS[day]}
              </span>
              <Toggle
                checked={!d.closed}
                onChange={(next) => toggleOpen(day, next)}
                label={`${DAY_LABELS[day]} open`}
              />
              {d.closed ? (
                <span className="font-body text-[13px] text-[#b7a78c]">Closed</span>
              ) : (
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <input
                    type="time"
                    id={idPrefix && `${idPrefix}${day}`}
                    aria-label={`${DAY_LABELS[day]} opening time`}
                    value={d.open ?? ""}
                    onChange={(e) => patchDay(day, { open: e.target.value })}
                    className={`${error ? timeInputErrCls : timeInputCls} ${timeInputWidthCls}`}
                  />
                  <span className="font-body text-[12px] text-[#596155]">to</span>
                  <input
                    type="time"
                    aria-label={`${DAY_LABELS[day]} closing time`}
                    value={d.close ?? ""}
                    onChange={(e) => patchDay(day, { close: e.target.value })}
                    className={`${error ? timeInputErrCls : timeInputCls} ${timeInputWidthCls}`}
                  />
                </div>
              )}
            </div>
            {error && <p className="font-body text-[12px] text-red-600 sm:ml-[104px]">{error}</p>}
          </div>
        );
      })}
    </div>
  );
}
