"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import { BrandsSoldAtThisShop, ShopsThatCarryThisBrand } from "@/components/stockists/ShopsAndBrandsEditors";
import { getMyCarriedBrands, getMyStockists, saveMyCarriedBrands, saveMyStockists } from "@/lib/dashboard-stockists";

/**
 * Owners add where shoppers can find them themselves (Tessa, Dec 2026): the shops, markets and
 * pop-ups that sell their products, and, for a shop, the local brands it sells. Same links as
 * the admin "Shops & brands" tab.
 */
export default function ShopsAndBrandsPage() {
  const { business } = useBusiness();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Shops &amp; Brands</h2>
        <p className="font-body text-[14px] text-[#596155] mt-2 max-w-[640px]">
          Connect your listing with other local businesses: the shops that sell your products, and the local brands you sell. Fill in whichever part fits your business, or both. Leave a part empty if it doesn&apos;t apply.
        </p>
      </div>
      <ShopsThatCarryThisBrand
        resourceKey={business.slug}
        selfId={business.id}
        load={(t) => getMyStockists(t, business.slug)}
        save={(t, stockists) => saveMyStockists(t, business.slug, stockists)}
        savedMessage="Saved. Your listing shows these places now."
        heading="Shops, markets and pop-ups that sell your products"
        intro={
          <>
            Add each place that sells your products. If the shop is on Check Local First, pick it from the list so your listing links to it, and
            your business shows up on that shop&apos;s page too. For anywhere else, like a farmers market or “Local pop-ups”, choose “Not on CLF” and
            type the name. They show on your listing under “Find us at” and “Where to find us”, in this order.
          </>
        }
      />
      <BrandsSoldAtThisShop
        resourceKey={business.slug}
        selfId={business.id}
        load={(t) => getMyCarriedBrands(t, business.slug)}
        save={(t, ids) => saveMyCarriedBrands(t, business.slug, ids)}
        heading="Local brands you sell"
        intro={
          <>
            If you&apos;re a shop that sells other local brands, pick them here. They show on your listing as “Local brands you&apos;ll find here”, and
            your shop shows up on each brand&apos;s listing. You can pick brands that have a live Check Local First listing.
          </>
        }
      />
    </div>
  );
}
