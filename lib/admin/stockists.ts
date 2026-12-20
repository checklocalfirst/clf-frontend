/**
 * The admin editor for where a brand is sold (API 061): GET/PUT
 * /admin/businesses/:id/stockists. A save sends the whole list, in order.
 */
import { apiFetch } from "../api";

export interface AdminStockist {
  id: number;
  shop_business_id: number | null;
  shop_name: string;
  shop_url: string | null;
  note: string | null;
  /** The linked shop's listing, so the editor can say whether it's live. */
  shop: ShopOption | null;
}

/** A business that can be linked as the shop. */
export interface ShopOption {
  id: number;
  name: string;
  slug: string;
  status: string;
}

export interface StockistsData {
  stockists: AdminStockist[];
  shop_options: ShopOption[];
}

export interface StockistInput {
  shop_business_id: number | null;
  shop_name: string;
  shop_url: string | null;
  note: string | null;
}

export function getAdminStockists(token: string, businessId: number): Promise<StockistsData> {
  return apiFetch<StockistsData>(`/admin/businesses/${businessId}/stockists`, { token });
}

export function saveAdminStockists(token: string, businessId: number, stockists: StockistInput[]): Promise<StockistsData> {
  return apiFetch<StockistsData>(`/admin/businesses/${businessId}/stockists`, {
    method: "PUT",
    token,
    body: JSON.stringify({ stockists }),
  });
}

/** The other side: the brands this business (a shop) carries. Same links, seen from the shop. */
export interface CarriedBrandsData {
  brands: ShopOption[];
  brand_options: ShopOption[];
}

export function getAdminCarriedBrands(token: string, shopId: number): Promise<CarriedBrandsData> {
  return apiFetch<CarriedBrandsData>(`/admin/businesses/${shopId}/carried-brands`, { token });
}

export function saveAdminCarriedBrands(token: string, shopId: number, brandIds: number[]): Promise<CarriedBrandsData> {
  return apiFetch<CarriedBrandsData>(`/admin/businesses/${shopId}/carried-brands`, {
    method: "PUT",
    token,
    body: JSON.stringify({ brand_ids: brandIds }),
  });
}
