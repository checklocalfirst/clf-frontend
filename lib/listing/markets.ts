import type { StockistInput } from "@/lib/admin/stockists";
import type { LocationType } from "./types";

/**
 * The markets signup offers to someone who sells at "Markets & pop-ups" (Tessa, Dec 2026: many
 * new businesses will be farmers' market sellers). Picking one fills in where and when, and
 * it's saved as a "Find us at" place on the listing. Check these each spring: dates move.
 */
export const MARKETS: readonly { name: string; address: string; when: string }[] = [
  { name: "Riverside Farmers Market", address: "Idlewild Park, near the ponds, 1900 Idlewild Dr, Reno", when: "Sundays, 9 AM to 1 PM" },
  { name: "The Village Farmers Market", address: "1117 California Ave, Reno", when: "Saturdays, 8 AM to noon, summer" },
  { name: "Tamarack Junction Farmers Market", address: "13101 S Virginia St, Reno", when: "Saturdays, 8 AM to noon, summer" },
  { name: "Sparks Tuesday Morning Market", address: "1231 Pyramid Way, Sparks", when: "Tuesdays, 8 AM to 1 PM" },
  { name: "Carson Farmers Market", address: "1111 E William St, Carson City", when: "Sundays, 8:30 AM to 1 PM, spring to fall" },
];
export const OTHER_MARKET = "Somewhere else";
export const MARKETS_VARY = "Different spots each time";
export const MARKET_CHOICES: readonly string[] = [...MARKETS.map((m) => m.name), OTHER_MARKET, MARKETS_VARY];

/** What signup keeps: the chips picked, and one market typed in. */
export interface MarketsValue {
  picked: string[];
  name: string;
  address: string;
  when: string;
}

export const EMPTY_MARKETS: MarketsValue = { picked: [], name: "", address: "", when: "" };

export function asksForMarkets(types: readonly LocationType[]): boolean {
  return types.includes("market");
}

/** Problems keyed by signup's field names. Empty when it's fine. */
export function marketProblems(value: MarketsValue): Record<string, string> {
  if (value.picked.length === 0) {
    return { markets: `Tap the markets you sell at. If it moves around, tap "${MARKETS_VARY}."` };
  }
  if (!value.picked.includes(OTHER_MARKET)) return {};
  return {
    ...(value.name.trim() ? {} : { market_name: "Enter the market's name." }),
    ...(value.address.trim() ? {} : { market_address: "Enter where the market is." }),
    ...(value.when.trim() ? {} : { market_when: 'Enter when you\'re there, like "First Saturdays, 10 to 2".' }),
  };
}

/** The "Find us at" places to save. The note is where and when (the API allows 120 characters). */
export function marketPlaces(value: MarketsValue): (StockistInput & { shop_name: string })[] {
  const place = (shop_name: string, note: string) => ({ shop_business_id: null, shop_name, shop_url: null, note });
  const places = MARKETS.filter((m) => value.picked.includes(m.name)).map((m) => place(m.name, `${m.address} · ${m.when}`));
  if (value.picked.includes(OTHER_MARKET) && value.name.trim()) {
    places.push(place(value.name.trim(), [value.address.trim(), value.when.trim()].filter(Boolean).join(" · ")));
  }
  if (value.picked.includes(MARKETS_VARY)) places.push(place("Local pop-ups", "Dates and places change"));
  return places;
}
