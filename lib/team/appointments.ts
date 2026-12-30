/**
 * The team's Appointments page (/team/appointments on the API): everyone's visits by week,
 * and your own hours, Zoom link and days off. Days and times are Reno's.
 */
import { apiFetch } from "../api";
import type { VisitKind, VisitPlace } from "../visits";

export interface Visit {
  id: number;
  date: string;
  /** "HH:MM" */
  start: string;
  end: string;
  kind: VisitKind;
  place: VisitPlace;
  staff: string;
  is_mine: boolean;
  owner_name: string;
  business_name: string;
  status: "booked" | "done" | "cancelled";
}

export interface AppointmentsWeek {
  week: string;
  this_week: string;
  visits: Visit[];
  days_off: { date: string; name: string }[];
  i_take_visits: boolean;
  /** First names of everyone else who can't be booked yet. */
  not_taking_visits: string[];
}

export interface VisitDetail extends Visit {
  phone: string;
  email: string;
  where: string;
  can_change: boolean;
  listing: { id: number; percent: number; missing: { label: string; required: boolean }[] } | null;
  maybe_a_home: boolean;
}

/** By weekday, "0" = Sunday. A missing day is a day off. */
export type WeeklyHours = Partial<Record<string, { start: string; end: string }>>;
export interface HoursInput {
  weekly: WeeklyHours;
  does_setup: boolean;
  zoom_url: string | null;
}
export interface MyHours extends HoursInput {
  time_off: { id: number; day: string; start: string | null; end: string | null }[];
}
export interface TimeOffInput {
  from: string;
  to: string;
  start: string;
  end: string;
}

export const KIND_LABELS: Record<VisitKind, string> = { help: "Free help", setup: "Setup, photos" };
export const WHERE_LABELS: Record<VisitPlace, string> = { zoom: "on Zoom", phone: "by phone", nest: "at The Nest", business: "at their shop" };

const PATH = "/team/appointments";
const send = <T>(token: string, method: string, path: string, body: object = {}) => apiFetch<T>(`${PATH}${path}`, { method, token, body: JSON.stringify(body) });

export const getWeek = (token: string, week?: string) => apiFetch<AppointmentsWeek>(`${PATH}${week ? `?week=${week}` : ""}`, { token });
export const getVisit = (token: string, id: number) => apiFetch<VisitDetail>(`${PATH}/${id}`, { token });
export const moveVisit = (token: string, id: number, date: string, time: string) => send<void>(token, "PUT", `/${id}/move`, { date, time });
export const cancelVisit = (token: string, id: number) => send<void>(token, "POST", `/${id}/cancel`);
export const markVisitDone = (token: string, id: number) => send<void>(token, "POST", `/${id}/done`);

export const getMyHours = (token: string) => apiFetch<MyHours>(`${PATH}/hours`, { token });
export const saveMyHours = (token: string, input: HoursInput) => send<MyHours>(token, "PUT", "/hours", input);
export const addTimeOff = (token: string, input: TimeOffInput) => send<{ still_booked: number }>(token, "POST", "/time-off", input);
export const removeTimeOff = (token: string, id: number) => send<void>(token, "DELETE", `/time-off/${id}`);
