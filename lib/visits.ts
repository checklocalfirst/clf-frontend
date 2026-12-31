/**
 * Booking someone from our team (/bookings on the API): the public booking page at /visit,
 * and the owner's private link to move or cancel. Days and times are Reno's.
 */
import { apiFetch } from "./api";
import { formatTime12h } from "./hours";
import { addDays, formatDay } from "./team/socialPlanner";

export type VisitKind = "help" | "setup";
export type VisitPlace = "zoom" | "phone" | "nest" | "business";

/**
 * Whether the setup visit costs $195 yet. Off while the pilot runs: Tessa decides when it
 * ends. Turning it on only changes the words, here and in the photo window at sign-up
 * (BookPhotos); taking payment isn't built.
 */
export const SETUP_FEE_ON = false;

/** Where each kind of visit can happen, the likeliest first. */
export const PLACES: Record<VisitKind, readonly VisitPlace[]> = {
  help: ["zoom", "phone", "nest", "business"],
  setup: ["business", "nest"],
};
export const PLACE_LABELS: Record<VisitPlace, string> = { zoom: "Zoom", phone: "Phone", nest: "The Nest", business: "My shop" };

export interface WeekOfTimes {
  /** The Monday shown. */
  week: string;
  /** All seven days, Monday first. Times are "HH:MM". */
  days: { date: string; times: string[] }[];
  has_earlier: boolean;
  has_later: boolean;
  next_open_week: string | null;
  any_open: boolean;
}

/** One week of open times. Leave `week` out for the first week that has any. */
export function getOpenTimes(kind: VisitKind, place: VisitPlace, week?: string): Promise<WeekOfTimes> {
  return apiFetch<WeekOfTimes>(`/bookings/times?${new URLSearchParams({ kind, place, ...(week ? { week } : {}) })}`);
}

export interface Slot {
  date: string;
  time: string;
}

/** "Wed, Jan 6 at 11:30 AM" */
export const slotLabel = ({ date, time }: Slot) => `${formatDay(date)} at ${formatTime12h(time)}`;

/** "Jan 4 to 8", or "Dec 28 to Jan 1" across two months. */
export function weekLabel(monday: string, lastDay = addDays(monday, 4)): string {
  const [start, end] = [monday, lastDay].map((day) => formatDay(day).split(", ")[1]);
  const [startMonth] = start.split(" ");
  const [endMonth, endDay] = end.split(" ");
  return `${start} to ${startMonth === endMonth ? endDay : end}`;
}

export interface VisitInput extends Slot {
  kind: VisitKind;
  place: VisitPlace;
  name: string;
  business_name: string;
  phone: string;
  email: string;
  address?: string;
}

export interface OwnerVisit {
  /** "Wednesday, January 6 at 11:30 AM" */
  when: string;
  starts_at: string;
  kind: VisitKind;
  place: VisitPlace;
  address: string | null;
  /** First name of whoever they'll meet. */
  with: string;
  status: "booked" | "done" | "cancelled";
  can_change: boolean;
}

const post = (path: string, body: object) => apiFetch<OwnerVisit>(`/bookings${path}`, { method: "POST", body: JSON.stringify(body) });

export const bookVisit = (input: VisitInput) => post("", input);
// The private token comes from the link's #fragment and only ever travels in a POST body,
// so it stays out of URLs that servers log.
export const viewVisit = (token: string) => post("/view", { token });
export const moveVisit = (token: string, slot: Slot) => post("/move", { token, ...slot });
export const cancelVisit = (token: string) => post("/cancel", { token });

/** How they'll meet, in a sentence. */
export function meetingLine({ place, address, with: who }: Pick<OwnerVisit, "place" | "address" | "with">): string {
  if (place === "zoom") return `You'll meet with ${who} on Zoom. The link is in your email.`;
  if (place === "phone") return `${who} will call you.`;
  if (place === "nest") return `${who} will meet you at ${address}.`;
  return `${who} will come to you at ${address}.`;
}
