import { apiFetch, type Paginated } from "../api";
import type { AccountType } from "../auth";
import type { BusinessStatus } from "../directory";

export interface AdminUser {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  account_type: AccountType;
  created_at: string;
  updated_at: string;
}

/** A business someone owns, as GET /admin/users/:id lists it. */
export interface OwnedBusiness {
  id: number;
  name: string;
  slug: string;
}

/** Where a listed business is; the admin list sends it, GET /admin/users/:id doesn't. */
export interface ListedBusiness extends OwnedBusiness {
  status: BusinessStatus;
  billing_status: string;
}

/** A person in GET /admin/users. */
export interface ListedUser extends AdminUser {
  /** The businesses they own. Missing from older APIs. */
  businesses?: ListedBusiness[];
  /** When they became a local member. Null for members from before Dec 30, 2026. */
  premium_since?: string | null;
}

/** GET /admin/users/:id: the user plus the businesses they own (missing from older APIs). */
export interface AdminUserDetail extends AdminUser {
  businesses?: OwnedBusiness[];
}

/** How each account type reads on the admin pages. */
export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  user: "Shopper",
  business: "Business owner",
  team: "Team",
  admin: "Admin",
};

/** The access levels an admin can give someone (business owners aren't changed here). */
export type AccessLevel = Extract<AccountType, "user" | "team" | "admin">;

/** Member, team (staff and interns) or admin. Admin-only; refuses your own account and the last admin. */
export function setAdminUserAccess(token: string, id: string, level: AccessLevel): Promise<{ user_id: string; account_type: AccessLevel }> {
  return apiFetch(`/admin/users/${id}/access`, {
    method: "PUT",
    token,
    body: JSON.stringify({ account_type: level }),
  });
}

/** The groups on the People page. The API sorts people into them. */
export type PeopleGroup = "owners" | "members" | "free" | "team";

export const PEOPLE_GROUPS: { group: PeopleGroup; title: string; about: string }[] = [
  { group: "owners", title: "Business owners", about: "People who signed up a business, and where that business is." },
  { group: "members", title: "Local members", about: "Shoppers with a local membership." },
  { group: "free", title: "Free accounts", about: "Shoppers who signed up but don't have a membership." },
  {
    group: "team",
    title: "Team and admins",
    about:
      "To give someone team access, ask them to make an ordinary account on the website first. Then open their name under Free accounts and choose Team. They'll see only the team pages, not owners' private details, money or the rest of admin.",
  },
];

/** GET /admin/users/groups: how many people are in each group. */
export function getPeopleCounts(token: string): Promise<Record<PeopleGroup, number>> {
  return apiFetch<Record<PeopleGroup, number>>("/admin/users/groups", { token });
}

/** "Live", "Not live yet" or "Not paid yet": where an owner's business is, in the listings board's words. */
export function businessStage({ status, billing_status }: Pick<ListedBusiness, "status" | "billing_status">): string {
  if (status === "suspended") return "Suspended";
  if (status === "rejected") return "Rejected";
  if (billing_status === "awaiting_payment") return "Not paid yet";
  return status === "approved" ? "Live" : "Not live yet";
}

/** One page of people, newest first, all or one `group`. `q` keeps those whose name or email has every word of it. */
export function listAdminUsers(
  token: string,
  params: { page?: number; limit?: number; q?: string; group?: PeopleGroup } = {}
): Promise<Paginated<ListedUser>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const q = params.q?.trim();
  if (q) qs.set("q", q);
  if (params.group) qs.set("group", params.group);
  const query = qs.toString();
  return apiFetch<Paginated<ListedUser>>(`/admin/users${query ? `?${query}` : ""}`, { token });
}

export function getAdminUser(token: string, id: string): Promise<AdminUserDetail> {
  return apiFetch<AdminUserDetail>(`/admin/users/${id}`, { token });
}

export function deleteAdminUser(token: string, id: string): Promise<void> {
  return apiFetch<void>(`/admin/users/${id}`, {
    method: "DELETE",
    token,
  });
}
