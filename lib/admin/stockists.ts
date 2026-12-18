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
