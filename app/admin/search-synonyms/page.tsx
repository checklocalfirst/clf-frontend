"use client";

import { use, useState } from "react";
import { useToken } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import {
  getSearchSynonyms,
  createSearchSynonym,
  deleteSearchSynonym,
  type SearchSynonym,
} from "@/lib/admin/synonyms";
import SearchWordsHeader from "@/components/admin/SearchWordsHeader";
import FormField from "@/components/FormField";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useFormSubmit } from "@/lib/useFormSubmit";
import ErrorSummary from "@/components/ErrorSummary";

const emptyForm = { term: "", synonym: "" };

export default function AdminSearchSynonymsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // ?term= prefills the form — the "Add synonym" shortcut on Missed searches links here.
  const rawTerm = use(searchParams).term;
  const initialTerm = typeof rawTerm === "string" ? rawTerm : "";
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();

  const { data: synonyms, loading, error, setData: setSynonyms } = useApiResource<SearchSynonym[]>((token) =>
    getSearchSynonyms(token)
  );

  const [values, setValues] = useState({ ...emptyForm, term: initialTerm });
  const form = useFormSubmit({ fields: { term: "Term", synonym: "Synonym" }, idPrefix: "synonym_" });

  const handleSubmit = form.handleSubmit(async () => {
    if (!token) return;
    try {
      const created = await createSearchSynonym(token, { term: values.term.trim(), synonym: values.synonym.trim() });
      setSynonyms((prev) => [...(prev ?? []), created]);
      setValues(emptyForm);
      toast.success("Synonym added.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        throw new ApiError(409, "That pair already exists (in one order or the other).", { code: err.code });
      }
      throw err;
    }
  });

  function handleDelete(s: SearchSynonym) {
    confirm.ask({
      title: "Delete this synonym?",
      body: `Searches for "${s.term}" will stop matching "${s.synonym}", and the other way around.`,
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deleteSearchSynonym(token, s.id);
        setSynonyms((prev) => prev?.filter((x) => x.id !== s.id) ?? null);
        toast.success("Synonym deleted.");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <SearchWordsHeader />
      <div className="flex flex-col gap-6 max-w-[560px]">
        <div>
          <p className="font-body text-[13px] text-[#596155]">
            Each pair works in both directions: adding &ldquo;chili crunch&rdquo; &harr; &ldquo;chili crisp&rdquo; means a
            search for either one also finds businesses that list the other. You only need to add a pair once.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6">
          <ErrorSummary {...form.summary} />
          <div className="flex flex-col md:flex-row gap-4">
            <FormField
              label="Term"
              {...form.field("term")}
              value={values.term}
              onChange={(e) => setValues((f) => ({ ...f, term: e.target.value }))}
              placeholder="chili crunch"
              className="flex-1"
            />
            <FormField
              label="Synonym"
              {...form.field("synonym")}
              value={values.synonym}
              onChange={(e) => setValues((f) => ({ ...f, synonym: e.target.value }))}
              placeholder="chili crisp"
              className="flex-1"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={form.submitting || !values.term.trim() || !values.synonym.trim()}
              className="bg-[#2c4a34] rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {form.submitting ? "Adding..." : "+ Add Pair"}
            </button>
          </div>
        </form>

        {loading && <p className="font-body text-[14px] text-[#596155]">Loading synonyms…</p>}
        {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

        <div className="flex flex-col gap-2">
          {synonyms?.length === 0 && (
            <p className="font-body text-[14px] text-[#596155]">No synonyms yet — add your first pair above.</p>
          )}
          {synonyms?.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 bg-white border border-[#dbe0d9] rounded-[12px] px-4 py-3"
            >
              <p className="font-display font-bold text-[14px] text-[#253022] min-w-0 break-words">
                {s.term} <span className="text-[#b7a78c] font-normal">&harr;</span> {s.synonym}
              </p>
              <button
                type="button"
                onClick={() => handleDelete(s)}
                className="flex-shrink-0 font-display font-bold text-[11px] text-[#b7a78c] uppercase hover:text-red-600 transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
      {confirm.dialog}
    </div>
  );
}
