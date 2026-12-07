import type { BusinessHours, BusinessHoursDay, DayKey } from "./directory";

// Sunday-first, matching both the backend's JSON shape and how every hours
// list/editor in the app displays the week.
export const DAY_KEYS: DayKey[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

export const DAY_LABELS: Record<DayKey, string> = {
  sunday: "Sunday",
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
};

// Sensible starting point for a business that's never set hours before —
// the API has no default of its own, so the client makes one up. The owner's
// listing wizard starts here; anything that edits someone else's listing should
// use BLANK_HOURS instead, so it never publishes hours nobody entered.
export const DEFAULT_HOURS: BusinessHours = DAY_KEYS.reduce((acc, day) => {
  acc[day] = { closed: false, open: "09:00", close: "17:00" };
  return acc;
}, {} as BusinessHours);

/**
 * A week with nothing filled in: every day open, with no times. validateHours() flags
 * every day until it has both times or is switched to Closed, so a save can only send
 * hours someone actually entered. Used when the admin adds hours to a business that has
 * none (the business's `hours` is null).
 */
export const BLANK_HOURS: BusinessHours = DAY_KEYS.reduce((acc, day) => {
  acc[day] = { closed: false, open: "", close: "" };
  return acc;
}, {} as BusinessHours);

export function formatTime12h(time: string): string {
  const [hStr, mStr] = time.split(":");
  const hour = Number(hStr);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function formatDayRange(day: BusinessHoursDay | undefined): string {
  if (!day || day.closed || !day.open || !day.close) return "Closed";
  return `${formatTime12h(day.open)} – ${formatTime12h(day.close)}`;
}

// Client-side mirror of the backend's own rule ("don't let someone pick a close
// time earlier than open") — catches it before the request round-trip.
export function validateHours(hours: BusinessHours): Partial<Record<DayKey, string>> {
  const errors: Partial<Record<DayKey, string>> = {};
  for (const day of DAY_KEYS) {
    const d = hours[day];
    if (!d || d.closed) continue;
    if (!d.open || !d.close) {
      errors[day] = "Set both an open and a close time.";
      continue;
    }
    if (d.open >= d.close) {
      errors[day] = "Open must be earlier than close.";
    }
  }
  return errors;
}

/**
 * validateHours() problems as form-summary fields, each starting with its day
 * ("Monday: Set both an open and a close time."), for `ApiError.validation()`. The
 * day rows show the bare message; the summary needs the day to make sense.
 */
export function hoursProblemFields(problems: Partial<Record<DayKey, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(problems).map(([day, message]) => [day, `${DAY_LABELS[day as DayKey]}: ${message}`])
  );
}

// Picks out hours problems by day from an ApiError's `fields`. Keys are dotted paths
// such as "hours.monday.open" (or "hours.mon.open"); older API versions used other
// shapes, so match a day name or its 3-letter short form anywhere in the key. Anything
// unmatched still appears in the form's ErrorSummary.
export function mapFieldErrorsToDays(
  fields: Readonly<Record<string, string>>
): Partial<Record<DayKey, string>> {
  const dayErrors: Partial<Record<DayKey, string>> = {};
  for (const [key, message] of Object.entries(fields)) {
    const lower = key.toLowerCase();
    const segments = lower.split(/[.\[\]_]+/);
    const day = DAY_KEYS.find((d) => lower.includes(d) || segments.includes(d.slice(0, 3)));
    if (day && !dayErrors[day]) dayErrors[day] = message;
  }
  return dayErrors;
}

/**
 * Every listing is in the Reno–Tahoe area, and owners enter their hours in local time, so
 * "open now" and "today" are worked out on Reno's clock, whatever the visitor's device says
 * (a phone set to another time zone, or the server rendering in UTC).
 */
export const BUSINESS_TIME_ZONE = "America/Los_Angeles";

// One formatter, reused: building an Intl.DateTimeFormat is comparatively slow.
const businessClock = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TIME_ZONE,
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The day of the week and minutes since midnight at `now`, on Reno's clock. */
export function businessTime(now: Date = new Date()): { day: DayKey; minutes: number } {
  const parts = Object.fromEntries(businessClock.formatToParts(now).map((p) => [p.type, p.value]));
  const day = DAY_KEYS.find((d) => d === parts.weekday?.toLowerCase()) ?? DAY_KEYS[now.getUTCDay()];
  // `% 24`: some engines write midnight as "24" even with hourCycle h23.
  const minutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  return { day, minutes };
}

/** Today's day key, on Reno's clock. */
export function todayKey(now: Date = new Date()): DayKey {
  return businessTime(now).day;
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// Returns null when hours aren't set at all, so callers can skip the badge
// rather than implying a definite open/closed state from missing data.
export function isOpenNow(hours: BusinessHours | null, now: Date = new Date()): boolean | null {
  if (!hours) return null;
  const { day: today, minutes } = businessTime(now);
  const day = hours[today];
  if (!day || day.closed || !day.open || !day.close) return false;
  return minutes >= toMinutes(day.open) && minutes < toMinutes(day.close);
}
