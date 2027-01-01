import { apiFetch, type Paginated } from "../api";
import type { Service, ServiceWithBusiness } from "../directory";

/** A row's `description`: what else search should match, which also puts the keyword on the listing (offeringNames). */
export const MORE_WORDS_LABEL = "Related words (optional)";
export const MORE_WORDS_HINT =
  'Separate them with commas. Shoppers can find the business by these too. If you add any, the keyword above also shows on the listing, under "What They Offer".';

export function listAdminServices(
  token: string,
  params: { page?: number; limit?: number } = {}
): Promise<Paginated<ServiceWithBusiness>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return apiFetch<Paginated<ServiceWithBusiness>>(`/admin/services${query ? `?${query}` : ""}`, { token });
}

export function getAdminService(token: string, id: number): Promise<ServiceWithBusiness> {
  return apiFetch<ServiceWithBusiness>(`/admin/services/${id}`, { token });
}

export function createAdminService(
  token: string,
  businessId: number,
  input: { name: string; description?: string; category_id: number }
): Promise<Service> {
  return apiFetch<Service>(`/admin/businesses/${businessId}/services`, {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function updateAdminService(
  token: string,
  id: number,
  patch: { name?: string; description?: string; category_id?: number }
): Promise<Service> {
  return apiFetch<Service>(`/admin/services/${id}`, {
    method: "PUT",
    token,
    body: JSON.stringify(patch),
  });
}

export function deleteAdminService(token: string, id: number): Promise<void> {
  return apiFetch<void>(`/admin/services/${id}`, {
    method: "DELETE",
    token,
  });
}
