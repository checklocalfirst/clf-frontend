import type { BusinessHours, DayKey } from "@/lib/directory";
import { DAY_KEYS, DAY_LABELS, validateHours } from "@/lib/hours";
import type { LocationType } from "./types";

/** Signup's hours: one opening and closing time, the days they apply to, and any exceptions. */
export interface QuickHoursValue {
  open: string;
  close: string;
  week: BusinessHours;
  /** "I don't keep set hours": the listing shows none. */
  none: boolean;
}

const CLOSED_WEEK = Object.fromEntries(DAY_KEYS.map((day) => [day, { closed: true }])) as BusinessHours;

export const EMPTY_QUICK_HOURS: QuickHoursValue = { open: "", close: "", week: CLOSED_WEEK, none: false };

export const QUICK_HOURS_MESSAGES = {
  days: 'Tap the days you\'re open, or choose "I don\'t keep set hours."',
  times: "Enter when you open and close.",
} as const;

/** Online-only and market sellers aren't asked: opening hours rarely apply to them. */
export function asksForHours(types: readonly LocationType[]): boolean {
  return types.some((type) => type === "storefront" || type === "appointment" || type === "service_area");
}

export function isOpenDay(value: QuickHoursValue, day: DayKey): boolean {
  return !value.week[day].closed;
}

export function toggleDay(value: QuickHoursValue, day: DayKey): QuickHoursValue {
  const next = isOpenDay(value, day) ? { closed: true } : { closed: false, open: value.open, close: value.close };
  return { ...value, week: { ...value.week, [day]: next } };
}

/** Changes the usual times, on every open day that still has them. A day set by hand keeps its own. */
export function setUsualTimes(value: QuickHoursValue, patch: { open?: string; close?: string }): QuickHoursValue {
  const next = { ...value, ...patch };
  next.week = Object.fromEntries(
    DAY_KEYS.map((day) => {
      const d = value.week[day];
      if (d.closed) return [day, d];
      return [
        day,
        { ...d, open: d.open === value.open ? next.open : d.open, close: d.close === value.close ? next.close : d.close },
      ];
    })
  ) as BusinessHours;
  return next;
}

/** What to fix before going on, or null. */
export function quickHoursProblem(value: QuickHoursValue): string | null {
  if (value.none) return null;
  const openDays = DAY_KEYS.filter((day) => isOpenDay(value, day));
  if (openDays.length === 0) return QUICK_HOURS_MESSAGES.days;
  if (openDays.some((day) => !value.week[day].open || !value.week[day].close)) return QUICK_HOURS_MESSAGES.times;
  const problems = validateHours(value.week);
  const day = DAY_KEYS.find((d) => problems[d]);
  return day ? `${DAY_LABELS[day]}: ${problems[day]}` : null;
}
