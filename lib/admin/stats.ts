import { apiFetch } from "../api";

export interface NewSignups {
  businesses: number;
  members: number;
  freeAccounts: number;
}

/** GET /admin/stats. Rejected and suspended businesses aren't counted. */
export interface AdminStats {
  businesses: {
    /** On a Premium plan, including the `freePremium` ones. */
    premium: number;
    freePremium: number;
    basic: number;
    /** Signed up but never paid; in neither plan's count. */
    unpaid: number;
  };
  /** People with a local membership. */
  members: number;
  /** Everyone else with a personal account (not owners, the team or admins). */
  freeAccounts: number;
  newLastDay: NewSignups;
  newLastWeek: NewSignups;
  /** `since` is the first day visits were counted, or null before the first one. */
  visits: { today: number; lastWeek: number; since: string | null };
}

export function getAdminStats(token: string): Promise<AdminStats> {
  return apiFetch<AdminStats>("/admin/stats", { token });
}
