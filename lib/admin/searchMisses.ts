import { apiFetch, type Paginated } from "../api";

export interface SearchMiss {
  id: number;
  query: string | null;
  category_slug: string | null;
  had_location: boolean;
  did_you_mean: string | null;
  created_at: string;
}

export function getRecentSearchMisses(
  token: string,
  params: { page?: number; limit?: number } = {}
): Promise<Paginated<SearchMiss>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return apiFetch<Paginated<SearchMiss>>(`/admin/search-misses/recent${query ? `?${query}` : ""}`, { token });
}
