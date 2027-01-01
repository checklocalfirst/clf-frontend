"use client";

import { useRef, useState, type ChangeEvent } from "react";
import FormField from "@/components/FormField";
import { brandNames, decodeText, fileProblem, MAX_BRANDS, mergeBrands, readBrandTable, type BrandsValue, type BrandTable } from "@/lib/listing/brandList";

/** How many names show before "Show all". */
const PREVIEW = 24;

/** How sign-up asks. The Keywords page takes any list, so it asks in its own words. */
const BRAND_WORDS = {
  title: "Do you carry other brands? (optional)",
  detail:
    "Send us your list, and shoppers searching for those brands can find you. We'll write the rest of your search keywords for you, and you can change them anytime from your dashboard.",
  button: "Add my brands",
};

/**
 * "Do you carry other brands?": a shop chooses a file or pastes a list, and sees the names
 * we found before anything is saved. The parent saves them (allBrands) as search keywords.
 * It starts closed, so businesses it's not for can go straight past.
 */
export default function BrandList({
  value: brands,
  onChange: change,
  words = BRAND_WORDS,
}: {
  value: BrandsValue;
  onChange: (value: BrandsValue) => void;
  words?: typeof BRAND_WORDS;
}) {
  const { names: value, pasted } = brands;
  const onChange = (names: string[]) => change({ ...brands, names });
  const [open, setOpen] = useState(value.length > 0);
  const fileInput = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The last file or paste, and the list before it, so another column can be picked.
  const [source, setSource] = useState<{ table: BrandTable; before: readonly string[] } | null>(null);
  const [showAll, setShowAll] = useState(false);

  function take(table: BrandTable, before: readonly string[], leftInBox = pasted) {
    const merged = mergeBrands(before, brandNames(table));
    setSource(table.headers && table.headers.length > 1 ? { table, before } : null);
    setProblem(
      merged.length > MAX_BRANDS
        ? `We can take ${MAX_BRANDS} names at a time, so we kept the first ${MAX_BRANDS}. Reply to any of our emails with the full list and we'll add the rest.`
        : merged.length === before.length
          ? "We didn't find any new names there. Try pasting just the names."
          : null
    );
    change({ names: merged.slice(0, MAX_BRANDS), pasted: merged.length > before.length ? leftInBox : pasted });
  }

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const wrong = fileProblem(file);
    if (wrong) return setProblem(wrong);
    try {
      take(readBrandTable(decodeText(await file.arrayBuffer())), value);
    } catch {
      setProblem("We couldn't read that file. Paste your list in the box below instead.");
    }
  }

  const shown = showAll ? value : value.slice(0, PREVIEW);
  const buttonCls =
    "h-[44px] px-5 rounded-[8px] border border-[#2c4a34] font-display font-bold text-[14px] text-[#2c4a34] hover:bg-[#f0f5ee] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <section aria-labelledby="brand-list" className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-5">
      <div className="flex flex-col gap-1">
        <h2 id="brand-list" className="font-display font-bold text-[16px] text-[#423926]">
          {words.title}
        </h2>
        <p className="font-body text-[13px] text-[#596155]">
          {words.detail}
        </p>
      </div>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className={`${buttonCls} self-start`}>
          {words.button}
        </button>
      )}
      {open && (
        <>
          <div className="flex flex-col gap-1">
            <button type="button" onClick={() => fileInput.current?.click()} className={`${buttonCls} self-start`}>
              Choose a file
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.numbers"
              aria-label="Your list as a file"
              onChange={choose}
              className="sr-only"
              tabIndex={-1}
            />
            <p className="font-body text-[12px] text-[#596155]">
              A CSV file works best. Most checkout systems, like Square or Shopify, can export your products as one.
            </p>
          </div>
          <FormField
            as="textarea"
            id="brand_list_paste"
            label="Or paste your list"
            placeholder="One on each line, or separated by commas"
            value={pasted}
            onChange={(e) => change({ ...brands, pasted: e.target.value })}
          />
          <button
            type="button"
            disabled={!pasted.trim()}
            onClick={() => take(readBrandTable(pasted), value, "")}
            className={`${buttonCls} self-start`}
          >
            Add this list
          </button>
          <div role="status" className="flex flex-col gap-3">
            {problem && <p className="font-body text-[13px] text-[#8a3b12]">{problem}</p>}
            {value.length > 0 && (
              <p className="font-body font-semibold text-[14px] text-[#2c4a34]">
                {value.length === 1 ? "1 name on your list" : `${value.length} names on your list`}
              </p>
            )}
          </div>
          {source?.table.headers && (
            <FormField
              as="select"
              id="brand_list_column"
              label="Not the right names? Pick the right column"
              value={String(source.table.column)}
              onChange={(e) => take({ ...source.table, column: Number(e.target.value) }, source.before)}
            >
              {source.table.headers.map((header, i) => (
                <option key={i} value={i}>
                  {header}
                </option>
              ))}
            </FormField>
          )}
          {value.length > 0 && (
            <>
              <ul aria-label="Names on your list" className="flex flex-wrap gap-2">
                {shown.map((name) => (
                  <li
                    key={name}
                    className="flex items-center gap-1 rounded-full bg-[#f0f5ee] border border-[#9ca889] pl-4 pr-1 py-1 font-body text-[13px] text-[#2c4a34]"
                  >
                    {name}
                    <button
                      type="button"
                      onClick={() => onChange(value.filter((n) => n !== name))}
                      aria-label={`Remove ${name}`}
                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#dbe0d9] cursor-pointer"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-5 font-body text-[13px] font-semibold text-[#2c4a34]">
                {value.length > PREVIEW && (
                  <button type="button" onClick={() => setShowAll(!showAll)} className="underline cursor-pointer">
                    {showAll ? "Show fewer" : `Show all ${value.length}`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSource(null);
                    setProblem(null);
                    onChange([]);
                  }}
                  className="underline cursor-pointer"
                >
                  Clear the list
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
