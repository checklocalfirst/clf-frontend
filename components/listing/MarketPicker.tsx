"use client";

import FormField from "@/components/FormField";
import { MARKET_CHOICES, marketPlaces, OTHER_MARKET, type MarketsValue } from "@/lib/listing/markets";
import ChipGroup from "./ui/ChipGroup";
import Notice from "./ui/Notice";

export const MARKET_FIELD_LABELS = {
  markets: "Markets",
  market_name: "Market name",
  market_address: "Address",
  market_when: "When are you there?",
} as const;

/** "Which markets do you sell at?" in signup: tap a market and its address and hours fill in. */
export default function MarketPicker({
  value,
  onChange,
  field,
}: {
  value: MarketsValue;
  onChange: (next: MarketsValue) => void;
  field: (name: keyof typeof MARKET_FIELD_LABELS) => { id: string; error?: string; onInput?: () => void };
}) {
  const places = marketPlaces(value);
  const toggle = (name: string) =>
    onChange({
      ...value,
      picked: value.picked.includes(name) ? value.picked.filter((p) => p !== name) : [...value.picked, name],
    });
  return (
    <section aria-label="Markets" className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
      <ChipGroup
        {...field("markets")}
        label="Which markets do you sell at?"
        hint="Tap every one that fits. We'll fill in the address and hours."
        options={MARKET_CHOICES.map((name) => ({ value: name, label: name }))}
        selected={value.picked}
        onToggle={toggle}
      />
      {value.picked.includes(OTHER_MARKET) && (
        <>
          <FormField
            label={MARKET_FIELD_LABELS.market_name}
            {...field("market_name")}
            maxLength={120}
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
          />
          <FormField
            label={MARKET_FIELD_LABELS.market_address}
            {...field("market_address")}
            placeholder="Street and city"
            maxLength={70}
            value={value.address}
            onChange={(e) => onChange({ ...value, address: e.target.value })}
          />
          <FormField
            label={MARKET_FIELD_LABELS.market_when}
            {...field("market_when")}
            placeholder="First Saturdays, 10 to 2"
            maxLength={45}
            value={value.when}
            onChange={(e) => onChange({ ...value, when: e.target.value })}
          />
        </>
      )}
      {places.length > 0 && (
        <Notice tone="success">
          <span className="font-semibold">Your listing will say &quot;Find us at&quot;</span>
          <ul className="mt-2 flex flex-col gap-2">
            {places.map((p) => (
              <li key={p.shop_name}>
                <span className="block font-semibold">{p.shop_name}</span>
                {p.note}
              </li>
            ))}
          </ul>
        </Notice>
      )}
    </section>
  );
}
