import { apiFetch } from "./api";
import type { AnalyticsEventType } from "./business-dashboard";
import type { ViewSource } from "./visitSource";

/** What a shopper can do on a listing besides look at it. */
export type InsightAction = Exclude<AnalyticsEventType, "page_view"> | "save";

export interface InsightDay {
  /** A Reno calendar day, YYYY-MM-DD. */
  day: string;
  views: number;
  actions: number;
}

/** GET /businesses/:slug/insights. The API's insights.service.ts says what each part counts. */
export interface Insights {
  days: InsightDay[];
  views: number;
  actions: Partial<Record<InsightAction, number>>;
  /** The same length of time before; null when the listing wasn't live for all of it. */
  before: { views: number; actions: Partial<Record<InsightAction, number>> } | null;
  sources: Partial<Record<ViewSource, number>>;
  searches: { since: string | null; shown: number; opened: number; top: { query: string; shown: number; opened: number }[] };
  saved_now: number;
  our_instagram: { stories: number; posts: number };
}

export function getInsights(token: string, slug: string, days: number): Promise<Insights> {
  return apiFetch<Insights>(`/businesses/${encodeURIComponent(slug)}/insights?days=${days}`, { token });
}

export function getAdminInsights(token: string, businessId: number, days: number): Promise<Insights> {
  return apiFetch<Insights>(`/admin/businesses/${businessId}/insights?days=${days}`, { token });
}

export const total = (counts: Partial<Record<string, number>>): number =>
  Object.values(counts).reduce<number>((sum, count) => sum + (count ?? 0), 0);

/** One column of the chart: a day, a week, or a month of a year. */
export interface Bar {
  /** Under the column: "Dec 30" or "Dec". */
  label: string;
  /** When pointed at: "Tue, Dec 30", "Dec 24 to Dec 30" or "December 2026". */
  title: string;
  views: number;
  actions: number;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (day: string) => formatter.format(new Date(`${day}T12:00:00Z`));
};
const shortDay = format({ month: "short", day: "numeric" });
const fullDay = format({ weekday: "short", month: "short", day: "numeric" });
const shortMonth = format({ month: "short" });
const fullMonth = format({ month: "long", year: "numeric" });
const weekday = format({ weekday: "long" });

const bar = (days: readonly InsightDay[], label: string, title: string): Bar => ({
  label,
  title,
  views: days.reduce((sum, { views }) => sum + views, 0),
  actions: days.reduce((sum, { actions }) => sum + actions, 0),
});

/** Few enough columns to read: days up to a month, weeks up to about three, then months. */
export function toBars(days: readonly InsightDay[]): Bar[] {
  if (days.length <= 31) return days.map((day) => bar([day], shortDay(day.day), fullDay(day.day)));

  if (days.length <= 100) {
    const bars: Bar[] = [];
    // Counted back from today, so the last week is a whole one.
    for (let end = days.length; end > 0; end -= 7) {
      const week = days.slice(Math.max(0, end - 7), end);
      const [first, last] = [week[0].day, week[week.length - 1].day];
      bars.unshift(bar(week, shortDay(first), first === last ? fullDay(first) : `${shortDay(first)} to ${shortDay(last)}`));
    }
    return bars;
  }

  const months = new Map<string, InsightDay[]>();
  for (const day of days) {
    const month = day.day.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), day]);
  }
  return [...months.values()].map((month) => bar(month, shortMonth(month[0].day), fullMonth(month[0].day)));
}

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Fewer views than this and the busiest day is only luck. */
const ENOUGH_VIEWS = 20;

/** Views by day of the week, Monday first, over whole weeks. Null when there's too little to say. */
export function viewsByWeekday(days: readonly InsightDay[]): { day: string; views: number }[] | null {
  const wholeWeeks = days.slice(days.length % 7);
  const counts = new Map(WEEK.map((day) => [day, 0]));
  for (const { day, views } of wholeWeeks) counts.set(weekday(day), (counts.get(weekday(day)) ?? 0) + views);
  const rows = [...counts].map(([day, views]) => ({ day, views }));
  const enough = wholeWeeks.length >= 28 && rows.reduce((sum, { views }) => sum + views, 0) >= ENOUGH_VIEWS;
  return enough ? rows : null;
}

/** A round number at or above `value`, for the top of a chart. */
export function niceCeil(value: number): number {
  if (value <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 4, 6, 8, 10].find((step) => step * size >= value) ?? 10) * size;
}
