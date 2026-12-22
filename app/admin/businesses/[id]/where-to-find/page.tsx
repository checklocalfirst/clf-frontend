"use client";

import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import { BrandsSoldAtThisShop, ShopsThatCarryThisBrand } from "@/components/stockists/ShopsAndBrandsEditors";
import { getAdminCarriedBrands, getAdminStockists, saveAdminCarriedBrands, saveAdminStockists } from "@/lib/admin/stockists";

/**
 * The admin business page's "Shops & brands" tab: where this business's products are sold
 * (if it's a brand) and which brands it sells (if it's a shop). Both edit the same links
 * (API 061), so each side fills in the other (Tessa, Dec 2026: one list wasn't self-explanatory).
 */
export default function AdminShopsAndBrandsPage() {
  const { business } = useAdminBusiness();
  return (
    <div className="flex flex-col gap-6">
      <ShopsThatCarryThisBrand
        resourceKey={business.id}
        selfId={business.id}
        load={(t) => getAdminStockists(t, business.id)}
        save={(t, stockists) => saveAdminStockists(t, business.id, stockists)}
        heading="1. Shops that carry this brand"
        intro={
          <>
            Fill this in when {business.name} is a brand whose products are sold in other shops. They show on {business.name}&apos;s listing as “Find
            us at” near the top and “Where to find us” under About, in this order. Each shop picked from CLF also lists {business.name} on its own page
            (part 2 of that shop&apos;s tab).
          </>
        }
      />
      <BrandsSoldAtThisShop
        resourceKey={business.id}
        selfId={business.id}
        load={(t) => getAdminCarriedBrands(t, business.id)}
        save={(t, ids) => saveAdminCarriedBrands(t, business.id, ids)}
        heading="2. Brands sold at this shop"
        intro={
          <>
            Fill this in when {business.name} is a shop that sells other local brands. They show on {business.name}&apos;s listing as “Local brands
            you&apos;ll find here” under About. Each brand also gets {business.name} added to its own “Find us at” (part 1 of that brand&apos;s tab). Only
            brands with a CLF listing can be picked.
          </>
        }
      />
    </div>
  );
}
