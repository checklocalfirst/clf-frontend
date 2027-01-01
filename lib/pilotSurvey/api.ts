// The pilot survey: the page owners open from their email, and the answers in the admin area.
// An owner's link carries a signed token in its #fragment (see lib/premiumChoice.ts). It is only
// ever sent in a POST body, so it stays out of URLs that servers log.
import { apiFetch } from "@/lib/api";
import type { Answers } from "./questions";

export interface SurveyView {
  business_name: string;
  business_slug: string;
  already_sent: boolean;
}

export function viewSurvey(token: string): Promise<SurveyView> {
  return apiFetch<SurveyView>("/pilot-survey/view", { method: "POST", body: JSON.stringify({ token }) });
}

export function sendSurvey(token: string, answers: Answers): Promise<void> {
  return apiFetch<void>("/pilot-survey", { method: "POST", body: JSON.stringify({ token, answers }) });
}

interface SurveyBusiness {
  id: number;
  name: string;
  slug: string;
}

export interface SurveyResponse {
  id: number;
  business: SurveyBusiness;
  answers: Answers;
  created_at: string;
}

export interface SurveyResults {
  /** Newest first. */
  responses: SurveyResponse[];
  /** Live listings with no answers yet. */
  waiting: (SurveyBusiness & { token: string | null })[];
}

export function getSurveyResults(token: string): Promise<SurveyResults> {
  return apiFetch<SurveyResults>("/admin/pilot-survey", { token });
}

/** The address to send a business. Browser only. */
export const surveyLink = (token: string) => `${window.location.origin}/pilot-survey#t=${token}`;

export function readSurveyToken(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("t") || null;
}
