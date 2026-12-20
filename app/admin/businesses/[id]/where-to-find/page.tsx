"use client";

import { useState } from "react";
import { useToken } from "@/lib/auth";
import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import { useApiResource } from "@/lib/useApiResource";
import {
  getAdminCarriedBrands,
  getAdminStockists,
  saveAdminCarriedBrands,
  saveAdminStockists,
  type AdminStockist,
  type CarriedBrandsData,
  type ShopOption,
  type StockistInput,
  type StockistsData,
} from "@/lib/admin/stockists";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";

/** One row being edited. `key` keeps React's rows steady while they move. */
interface Row extends StockistInput {
  key: number;
}

let nextKey = 1;

function toRows(stockists: AdminStockist[]): Row[] {
  return stockists.map((s) => ({ key: nextKey++, shop_business_id: s.shop_business_id, shop_name: s.shop_name, shop_url: s.shop_url, note: s.note }));
}

function emptyRow(): Row {
  return { key: nextKey++, shop_business_id: null, shop_name: "", shop_url: null, note: null };
}

const NOT_ON_CLF = "";

const smallBtn =
  "font-body text-[12px] text-[#596155] border border-[#dbe0d9] rounded-[6px] px-2 py-1 hover:bg-[#f4f3ee] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

function RowEditor({
  row,
  index,
  count,
  options,
  errors,
  onChange,
  onMove,
  onRemove,
}: {
  row: Row;
  index: number;
  count: number;
  options: ShopOption[];
  errors: Record<string, string>;
  onChange: (row: Row) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const linked = options.find((o) => o.id === row.shop_business_id) ?? null;
  const err = (field: string) => errors[`stockists.${index}.${field}`];
  const id = (field: string) => `stockist_${row.key}_${field}`;
  return (
    <li className="flex flex-col gap-3 border border-[#dbe0d9] rounded-[12px] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display font-bold text-[13px] text-[#423926]">Place {index + 1}</span>
        <div className="flex gap-1">
          <button type="button" className={smallBtn} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move place ${index + 1} up`}>
            ↑
          </button>
          <button type="button" className={smallBtn} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move place ${index + 1} down`}>
            ↓
          </button>
          <button type="button" className={smallBtn} onClick={onRemove}>
            Remove
          </button>
        </div>
      </div>
      <FormField
        as="select"
        label="Shop on Check Local First"
        id={id("shop_business_id")}
        hint="Pick the shop's listing so the name links to it. Choose “Not on CLF” for anywhere else, like a market or “Local pop-ups”."
        error={err("shop_business_id")}
        value={row.shop_business_id ?? NOT_ON_CLF}
        onChange={(e) => {
          const picked = options.find((o) => String(o.id) === e.target.value) ?? null;
          onChange(picked ? { ...row, shop_business_id: picked.id, shop_name: picked.name, shop_url: null } : { ...row, shop_business_id: null });
        }}
      >
        <option value={NOT_ON_CLF}>Not on CLF</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.status === "approved" ? "" : " (not live yet)"}
          </option>
        ))}
      </FormField>
      {linked && linked.status !== "approved" && (
        <p className="font-body text-[12px] text-[#7a6a4d]">
          {linked.name} isn&apos;t live yet, so the listing shows its name without a link. The link appears by itself once it goes live.
        </p>
      )}
      {!linked && (
        <>
          <FormField label="Name shown" id={id("shop_name")} error={err("shop_name")} value={row.shop_name} onChange={(e) => onChange({ ...row, shop_name: e.target.value })} />
          <FormField
            label="Website (optional)"
            id={id("shop_url")}
            hint="With a website, it gets a card that links there. Without one, it's listed by name only."
            error={err("shop_url")}
            value={row.shop_url ?? ""}
            onChange={(e) => onChange({ ...row, shop_url: e.target.value || null })}
          />
        </>
      )}
      <FormField
        label="Note (optional)"
        id={id("note")}
        hint="A short extra line on the card, like “Saturdays, May to October”."
        error={err("note")}
        value={row.note ?? ""}
        onChange={(e) => onChange({ ...row, note: e.target.value || null })}
      />
    </li>
  );
}

/**
 * Part 1, for a brand: the local shops that carry it (API 061). Shown on its listing as "Find us
 * at" near the top and "Where to find us" cards under About; each linked shop's listing then
 * lists the brand under "Local brands you'll find here".
 */
function ShopsThatCarryThisBrand() {
  const token = useToken();
  const { business } = useAdminBusiness();
  const toast = useToast();
  const { data, loading, error } = useApiResource<StockistsData>((t) => getAdminStockists(t, business.id), [business.id]);

  const [rows, setRows] = useState<Row[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Start editing from what's saved, once it arrives (and again after each save).
  const [loaded, setLoaded] = useState<StockistsData | null>(null);
  if (data && data !== loaded) {
    setLoaded(data);
    setRows(toRows(data.stockists));
  }

  const options = (loaded?.shop_options ?? []).filter((o) => o.id !== business.id);

  function update(index: number, row: Row) {
    setRows((rs) => rs && rs.map((r, i) => (i === index ? row : r)));
  }
  function move(from: number, to: number) {
    setRows((rs) => {
      if (!rs) return rs;
      const next = [...rs];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row!);
      return next;
    });
    setErrors({});
  }
  function remove(index: number) {
    setRows((rs) => rs && rs.filter((_, i) => i !== index));
    setErrors({});
  }

  async function handleSave() {
    if (!token || !rows) return;
    setSaving(true);
    setErrors({});
    try {
      const saved = await saveAdminStockists(
        token,
        business.id,
        rows.map((r) => ({ shop_business_id: r.shop_business_id, shop_name: r.shop_name, shop_url: r.shop_url, note: r.note })),
      );
      setLoaded(saved);
      setRows(toRows(saved.stockists));
      toast.success("Where to find them saved.");
    } catch (err) {
      if (err instanceof ApiError && err.hasFieldErrors) setErrors({ ...err.fields });
      toast.error(err instanceof ApiError ? err.message : "Couldn't save. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 max-w-[720px]">
      <div>
        <h3 className="font-display font-bold text-[18px] text-[#423926]">1. Shops that carry this brand</h3>
        <p className="font-body text-[13px] text-[#596155] mt-1">
          Fill this in when {business.name} is a brand whose products are sold in other shops. They show on {business.name}&apos;s listing as “Find
          us at” near the top and “Where to find us” under About, in this order. Each shop picked from CLF also lists {business.name} on its own page
          (part 2 of that shop&apos;s tab).
        </p>
      </div>

      {loading && !rows && <p className="font-body text-[13px] text-[#596155]">Loading…</p>}
      {error && !rows && <p className="font-body text-[13px] text-red-600">{error}</p>}

      {rows && (
        <>
          {rows.length === 0 ? (
            <p className="font-body text-[13px] text-[#596155]">No places yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {rows.map((row, i) => (
                <RowEditor
                  key={row.key}
                  row={row}
                  index={i}
                  count={rows.length}
                  options={options}
                  errors={errors}
                  onChange={(r) => update(i, r)}
                  onMove={(to) => move(i, to)}
                  onRemove={() => remove(i)}
                />
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setRows((rs) => [...(rs ?? []), emptyRow()])}
              disabled={rows.length >= 20}
              className="border-2 border-[#2c4a34] rounded-[8px] px-5 py-[10px] font-display font-bold text-[14px] text-[#2c4a34] uppercase hover:bg-[#f4f3ee] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              + Add a place
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? "Saving..." : "Save shops"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const btnCls =
  "bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

/**
 * Part 2, for a shop: the brands sold there. The same links as part 1, seen from the shop's
 * side: adding a brand here adds this shop to that brand's "Shops that carry this brand", and
 * removing it takes this shop off that brand's list. Shown on this shop's listing as "Local
 * brands you'll find here". Only brands with a CLF listing can be picked.
 */
function BrandsSoldAtThisShop() {
  const token = useToken();
  const { business } = useAdminBusiness();
  const toast = useToast();
  const { data, loading, error } = useApiResource<CarriedBrandsData>((t) => getAdminCarriedBrands(t, business.id), [business.id]);

  const [ids, setIds] = useState<number[] | null>(null);
  const [adding, setAdding] = useState("");
  const [saving, setSaving] = useState(false);

  const [loaded, setLoaded] = useState<CarriedBrandsData | null>(null);
  if (data && data !== loaded) {
    setLoaded(data);
    setIds(data.brands.map((b) => b.id));
  }

  const options = (loaded?.brand_options ?? []).filter((o) => o.id !== business.id);
  const byId = new Map(options.map((o) => [o.id, o]));
  const addable = options.filter((o) => !ids?.includes(o.id));

  async function handleSave() {
    if (!token || !ids) return;
    setSaving(true);
    try {
      const saved = await saveAdminCarriedBrands(token, business.id, ids);
      setLoaded(saved);
      setIds(saved.brands.map((b) => b.id));
      toast.success("Brands saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 max-w-[720px]" data-brands-sold-here="">
      <div>
        <h3 className="font-display font-bold text-[18px] text-[#423926]">2. Brands sold at this shop</h3>
        <p className="font-body text-[13px] text-[#596155] mt-1">
          Fill this in when {business.name} is a shop that sells other local brands. They show on {business.name}&apos;s listing as “Local brands
          you&apos;ll find here” under About. Each brand also gets {business.name} added to its own “Find us at” (part 1 of that brand&apos;s tab). Only
          brands with a CLF listing can be picked.
        </p>
      </div>

      {loading && !ids && <p className="font-body text-[13px] text-[#596155]">Loading…</p>}
      {error && !ids && <p className="font-body text-[13px] text-red-600">{error}</p>}

      {ids && (
        <>
          {ids.length === 0 ? (
            <p className="font-body text-[13px] text-[#596155]">No brands yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {ids.map((id) => {
                const brand = byId.get(id);
                return (
                  <li key={id} className="flex items-center justify-between gap-3 border border-[#dbe0d9] rounded-[10px] px-4 py-2">
                    <span className="font-body text-[14px] text-[#423926]">
                      {brand?.name ?? `Business #${id}`}
                      {brand && brand.status !== "approved" && <span className="text-[#7a6a4d]"> (not live yet, so it isn&apos;t shown until it goes live)</span>}
                    </span>
                    <button type="button" className={smallBtn} onClick={() => setIds((xs) => xs && xs.filter((x) => x !== id))}>
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <FormField as="select" label="Add a brand" id="carried_brand_add" value={adding} onChange={(e) => setAdding(e.target.value)}>
                <option value="">Choose a brand on CLF…</option>
                {addable.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                    {o.status === "approved" ? "" : " (not live yet)"}
                  </option>
                ))}
              </FormField>
            </div>
            <button
              type="button"
              disabled={!adding}
              onClick={() => {
                setIds((xs) => [...(xs ?? []), Number(adding)]);
                setAdding("");
              }}
              className="border-2 border-[#2c4a34] rounded-[8px] px-5 py-[10px] font-display font-bold text-[14px] text-[#2c4a34] uppercase hover:bg-[#f4f3ee] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              + Add
            </button>
          </div>
          <button type="button" onClick={handleSave} disabled={saving} className={`self-start ${btnCls}`}>
            {saving ? "Saving..." : "Save brands"}
          </button>
        </>
      )}
    </div>
  );
}

/**
 * The admin business page's "Shops & brands" tab: where this business's products are sold
 * (if it's a brand) and which brands it sells (if it's a shop). Both edit the same links
 * (API 061), so each side fills in the other (Tessa, Dec 2026: one list wasn't self-explanatory).
 */
export default function AdminShopsAndBrandsPage() {
  return (
    <div className="flex flex-col gap-6">
      <ShopsThatCarryThisBrand />
      <BrandsSoldAtThisShop />
    </div>
  );
}
