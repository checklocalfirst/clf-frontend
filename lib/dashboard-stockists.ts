/**
 * The owner dashboard's "Where to Find Us" page: the same links as the admin "Shops & brands"
 * tab (API 061), for the owner's own business. Owners can pick only live listings.
 */
import { apiFetch } from "./api";
import type { CarriedBrandsData, StockistInput, StockistsData } from "./admin/stockists";

const base = (slug: string) => `/businesses/${encodeURIComponent(slug)}`;

export function getMyStockists(token: string, slug: string): Promise<StockistsData> {
  return apiFetch<StockistsData>(`${base(slug)}/stockists`, { token });
}

export function saveMyStockists(token: string, slug: string, stockists: StockistInput[]): Promise<StockistsData> {
  return apiFetch<StockistsData>(`${base(slug)}/stockists`, { method: "PUT", token, body: JSON.stringify({ stockists }) });
}

export function getMyCarriedBrands(token: string, slug: string): Promise<CarriedBrandsData> {
  return apiFetch<CarriedBrandsData>(`${base(slug)}/carried-brands`, { token });
}

export function saveMyCarriedBrands(token: string, slug: string, brandIds: number[]): Promise<CarriedBrandsData> {
  return apiFetch<CarriedBrandsData>(`${base(slug)}/carried-brands`, { method: "PUT", token, body: JSON.stringify({ brand_ids: brandIds }) });
}
