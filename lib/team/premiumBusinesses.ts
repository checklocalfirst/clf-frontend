import { apiFetch } from "../api";

export interface PremiumBusiness {
  id: number;
  slug: string;
}

/** Every business on Premium. Open to team accounts as well as admins. */
export function getPremiumBusinesses(token: string): Promise<PremiumBusiness[]> {
  return apiFetch<PremiumBusiness[]>("/team/premium-businesses", { token });
}
