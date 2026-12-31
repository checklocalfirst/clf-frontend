"use client";

import { useState } from "react";
import FormField from "@/components/FormField";
import type { ShopOption } from "@/lib/admin/stockists";
import { linkOptions, type LinkChoice, type LocalLinksData } from "@/lib/listing/localLinks";

/** One side of the links: choosing a name adds it, and × takes it off. */
function Picker({ id, label, options, value, onChange }: { id: string; label: string; options: ShopOption[]; value: number[]; onChange: (ids: number[]) => void }) {
  const picked = options.filter((o) => value.includes(o.id));
  return (
    <div className="flex flex-col gap-3">
      <FormField as="select" id={id} label={label} value="" onChange={(e) => e.target.value && onChange([...value, Number(e.target.value)])}>
        <option value="">Choose a business</option>
        {options
          .filter((o) => !value.includes(o.id))
          .map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
      </FormField>
      {picked.length > 0 && (
        <ul aria-label={label} className="flex flex-wrap gap-2">
          {picked.map((o) => (
            <li
              key={o.id}
              className="flex items-center gap-1 rounded-full bg-[#f0f5ee] border border-[#9ca889] pl-4 pr-1 py-1 font-body text-[13px] text-[#2c4a34]"
            >
              {o.name}
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== o.id))}
                aria-label={`Remove ${o.name}`}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#dbe0d9] cursor-pointer"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Under "Do you carry other brands?": links to businesses already on Check Local First, both
 * ways. Starts closed, so businesses it's not for can go straight past. The parent saves it.
 */
export default function LocalLinks({ data, value, onChange }: { data: LocalLinksData; value: LinkChoice; onChange: (value: LinkChoice) => void }) {
  const [open, setOpen] = useState(value.brands.length + value.shops.length > 0);
  const options = linkOptions(data);
  return (
    <section aria-labelledby="local-links" className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
      <div className="flex flex-col gap-1">
        <h2 id="local-links" className="font-display font-bold text-[16px] text-[#423926]">
          See anyone you know? (optional)
        </h2>
        <p className="font-body text-[13px] text-[#596155]">
          If you carry a brand that&apos;s on Check Local First, or one of our shops carries yours, link up. You&apos;ll
          show up on each other&apos;s listings once yours is live.
        </p>
      </div>
      {open ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Picker id="local_links_brands" label="Local brands you carry" options={options.brands} value={value.brands} onChange={(brands) => onChange({ ...value, brands })} />
          <Picker id="local_links_shops" label="Shops that carry your products" options={options.shops} value={value.shops} onChange={(shops) => onChange({ ...value, shops })} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-[44px] px-5 self-start rounded-[8px] border border-[#2c4a34] font-display font-bold text-[14px] text-[#2c4a34] hover:bg-[#f0f5ee] cursor-pointer"
        >
          Link a local business
        </button>
      )}
    </section>
  );
}
