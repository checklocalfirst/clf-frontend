/**
 * Links to other Check Local First businesses, picked while signing up: the local brands this
 * business carries, and the shops that carry its products. The same links as the dashboard's
 * "Shops & Brands" page.
 */
import type { CarriedBrandsData, ShopOption, StockistsData } from "../admin/stockists";
import { getMyCarriedBrands, getMyStockists, saveMyCarriedBrands, saveMyStockists } from "../dashboard-stockists";

export interface LocalLinksData {
  shops: StockistsData;
  brands: CarriedBrandsData;
}

/** Ids of the businesses picked. */
export interface LinkChoice {
  brands: number[];
  shops: number[];
}

export async function loadLocalLinks(token: string, slug: string): Promise<LocalLinksData> {
  const [shops, brands] = await Promise.all([getMyStockists(token, slug), getMyCarriedBrands(token, slug)]);
  return { shops, brands };
}

/** What's linked already. */
export function linkChoice({ shops, brands }: LocalLinksData): LinkChoice {
  return {
    brands: brands.brands.map((b) => b.id),
    shops: shops.stockists.flatMap((s) => (s.shop_business_id === null ? [] : [s.shop_business_id])),
  };
}

/** Everyone who can be picked, with the ones already linked (which may not be live). */
export function linkOptions({ shops, brands }: LocalLinksData): { brands: ShopOption[]; shops: ShopOption[] } {
  const all = (options: ShopOption[], linked: ShopOption[]) => [...new Map([...linked, ...options].map((o) => [o.id, o])).values()];
  return {
    brands: all(brands.brand_options, brands.brands),
    shops: all(shops.shop_options, shops.stockists.flatMap((s) => s.shop ?? [])),
  };
}

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Saves only the side that changed. Markets and pop-ups on the same list are kept. */
export async function saveLocalLinks(token: string, slug: string, data: LocalLinksData, choice: LinkChoice): Promise<void> {
  const before = linkChoice(data);
  if (!same(before.shops, choice.shops)) {
    const kept = data.shops.stockists
      .filter((s) => s.shop_business_id === null || choice.shops.includes(s.shop_business_id))
      .map(({ shop_business_id, shop_name, shop_url, note }) => ({ shop_business_id, shop_name, shop_url, note }));
    const added = data.shops.shop_options
      .filter((o) => choice.shops.includes(o.id) && !before.shops.includes(o.id))
      .map((o) => ({ shop_business_id: o.id, shop_name: o.name, shop_url: null, note: null }));
    await saveMyStockists(token, slug, [...kept, ...added]);
  }
  if (!same(before.brands, choice.brands)) await saveMyCarriedBrands(token, slug, choice.brands);
}
