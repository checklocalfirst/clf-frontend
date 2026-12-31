import { apiFetch, type Paginated } from "../api";
import type { AccountType } from "../auth";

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

/** One page of people, newest first. `q` keeps those whose name or email has every word of it. */
export function listAdminUsers(
  token: string,
  params: { page?: number; limit?: number; q?: string } = {}
): Promise<Paginated<AdminUser>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const q = params.q?.trim();
  if (q) qs.set("q", q);
  const query = qs.toString();
  return apiFetch<Paginated<AdminUser>>(`/admin/users${query ? `?${query}` : ""}`, { token });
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
