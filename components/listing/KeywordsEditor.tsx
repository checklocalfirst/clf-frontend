"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { createService, deleteService, getMyServices } from "@/lib/business-dashboard";
import type { Service } from "@/lib/directory";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";

/**
 * The owner's search keywords as removable chips. Each keyword is a row of the API's
 * `services` table (search matches on them), so adding or removing one saves straight away.
 *
 * New keywords are filed under the listing's main category, because the API requires a
 * category per row. (Older rows may also have a description; it's kept, just not shown.)
 * This is the one owner editor for keywords, used by the wizard's keywords step
 * (/dashboard/services redirects there).
 */
export default function KeywordsEditor({
  token,
  slug,
  categoryId,
}: {
  token: string;
  slug: string;
  /** Category for new keywords; null until the owner picks one. */
  categoryId: number | null;
}) {
  const { data, loading, error, setData } = useApiResource<Service[]>((t) => getMyServices(t, slug), [slug]);
  const [draft, setDraft] = useState("");
  const form = useFormSubmit({ fields: { name: { label: "Keyword", id: "keyword_name" } } });
  const keywords = data ?? [];
  // The saved list as of the last save, for duplicate checks in queued adds (state can lag).
  const latest = useRef<Service[]>([]);
  useEffect(() => {
    latest.current = data ?? [];
  }, [data]);
  // Every add and remove waits here and saves in order, one at a time, so a fast typist
  // (or a slow connection) never loses what they typed: a keyword added while a remove is
  // still saving used to find the form busy and was dropped.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [saving, setSaving] = useState<string[]>([]);
  const [removing, setRemoving] = useState<number[]>([]);

  function enqueue(task: () => Promise<void>) {
    queue.current = queue.current.then(task);
  }

  async function reload() {
    const list = await getMyServices(token, slug);
    latest.current = list;
    setData(list);
  }

  function add() {
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name) return;
    setDraft("");
    setSaving((names) => [...names, name]);
    enqueue(async () => {
      const result = await form.run(async () => {
        if (categoryId === null) {
          throw ApiError.validation({ name: "Choose a category first, then add keywords." });
        }
        if (latest.current.some((k) => k.name.toLowerCase() === name.toLowerCase())) {
          throw ApiError.validation({ name: `"${name}" is already on your list.` });
        }
        await createService(token, slug, { name, category_id: categoryId });
        await reload();
      });
      setSaving((names) => names.filter((n) => n !== name));
      // Give the text back so it can be fixed, unless they've started typing something else.
      if (!result.ok) setDraft((current) => current || name);
    });
  }

  function remove(keyword: Service) {
    if (removing.includes(keyword.id)) return;
    setRemoving((ids) => [...ids, keyword.id]);
    enqueue(async () => {
      await form.run(async () => {
        try {
          await deleteService(token, slug, keyword.id);
        } catch (err) {
          // Already gone (removed in another tab): just refresh the list.
          if (!(err instanceof ApiError && err.status === 404)) throw err;
        }
        await reload();
      });
      setRemoving((ids) => ids.filter((id) => id !== keyword.id));
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      // Enter adds a keyword; it must not submit the step's form.
      e.preventDefault();
      add();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ErrorSummary {...form.summary} />
      {error && <p className="font-body text-[13px] text-red-600">{error}</p>}

      <ul aria-label="Your keywords" className="flex flex-wrap gap-2 min-h-[40px]">
        {loading && <li className="font-body text-[13px] text-[#596155]">Loading your keywords…</li>}
        {!loading && keywords.length === 0 && saving.length === 0 && (
          <li className="font-body text-[13px] text-[#596155]">No keywords yet.</li>
        )}
        {keywords.map((k) => (
          <li
            key={k.id}
            className="flex items-center gap-1 rounded-full bg-[#f0f5ee] border border-[#9ca889] pl-4 pr-1 py-1 font-body text-[13px] text-[#2c4a34]"
          >
            {k.name}
            <button
              type="button"
              onClick={() => remove(k)}
              disabled={removing.includes(k.id)}
              aria-label={`Remove ${k.name}`}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#dbe0d9] cursor-pointer disabled:opacity-50"
            >
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
        {saving.map((name) => (
          <li
            key={`saving-${name}`}
            className="flex items-center rounded-full border border-dashed border-[#9ca889] px-4 py-1 font-body text-[13px] text-[#596155]"
          >
            {name}
            <span aria-hidden="true" className="ml-1">…</span>
            <span className="sr-only"> (saving)</span>
          </li>
        ))}
      </ul>

      <div className="flex gap-3 items-end">
        <FormField
          label="Keywords you know you want"
          {...form.field("name")}
          className="flex-1"
          placeholder="Type one, press Enter"
          autoComplete="off"
          maxLength={100}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            form.clearFieldError("name");
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          onClick={add}
          // Adds queue behind whatever is saving, like Enter does.
          disabled={!draft.trim()}
          className="h-[44px] px-5 rounded-[8px] border border-[#2c4a34] font-display font-bold text-[14px] text-[#2c4a34] hover:bg-[#f0f5ee] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Add
        </button>
      </div>
    </div>
  );
}
