import { apiFetch } from "./api";
import type { AccountType } from "./auth";

export interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  account_type: AccountType;
  created_at: string;
  updated_at: string;
  /** A copy of the membership for the rest of the site. The membership page reads Stripe through lib/premium.ts instead. */
  is_premium?: boolean;
}

export interface UserProfileInput {
  first_name?: string;
  last_name?: string;
  email?: string;
  /** "" clears the phone. */
  phone?: string;
}

export function getMe(token: string): Promise<UserProfile> {
  return apiFetch<UserProfile>("/users/me", { token });
}

export function updateMe(token: string, patch: UserProfileInput): Promise<UserProfile> {
  return apiFetch<UserProfile>("/users/me", {
    method: "PUT",
    token,
    body: JSON.stringify(patch),
  });
}
