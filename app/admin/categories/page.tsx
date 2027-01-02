"use client";

import Banner from "@/components/admin/look/Banner";
import { useState } from "react";
import Link from "next/link";
import { useToken } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import { getCategories, type Category } from "@/lib/directory";
import { updateAdminCategory, createCategory, deleteCategory } from "@/lib/admin/categories";
import FormField from "@/components/FormField";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useFormSubmit } from "@/lib/useFormSubmit";
import ErrorSummary from "@/components/ErrorSummary";

const emptyForm = { name: "", slug: "" };

export default function AdminCategoriesPage() {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();

  const { data: categories, loading, error, setData: setCategories } = useApiResource<Category[]>(() =>
    getCategories()
  );

  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [values, setValues] = useState(emptyForm);
  const form = useFormSubmit({ fields: { name: "Name", slug: "Slug" }, idPrefix: "category_" });

  function startEdit(c: Category) {
    setValues({ name: c.name, slug: c.slug });
    form.clearErrors();
    setEditingId(c.id);
  }

  function startCreate() {
    setValues(emptyForm);
    form.clearErrors();
    setEditingId("new");
  }

  const handleSubmit = form.handleSubmit(async () => {
    if (!token) return;
    if (editingId === "new") {
      const created = await createCategory(token, values);
      setCategories((prev) => [...(prev ?? []), created]);
      toast.success("Category created.");
    } else if (typeof editingId === "number") {
      const updated = await updateAdminCategory(token, editingId, values);
      setCategories((prev) => prev?.map((c) => (c.id === editingId ? updated : c)) ?? null);
      toast.success("Category updated.");
    }
    setEditingId(null);
  });

  function handleDelete(c: Category) {
    confirm.ask({
      title: "Delete this category?",
      body: `"${c.name}" will be removed. This fails if any keyword is still assigned to it.`,
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deleteCategory(token, c.id);
        setCategories((prev) => prev?.filter((cat) => cat.id !== c.id) ?? null);
        toast.success("Category deleted.");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/businesses" className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors w-fit">
        ← Back to Businesses
      </Link>
      <Banner compact title="Categories" script="Everyone has a place here." photos={["/membership/mane-collective-brows.jpg"]} photoPosition="50% 50%">
        {editingId === null && (
          <button
            type="button"
            onClick={startCreate}
            className="w-fit bg-[#faf6e9] text-[#253022] rounded-[8px] px-4 py-2 font-display font-bold text-[12px] uppercase hover:bg-white transition-colors cursor-pointer"
          >
            + Add Category
          </button>
        )}
      </Banner>
      <div className="flex flex-col gap-6 max-w-[560px]">
        {loading && <p className="font-body text-[14px] text-[#596155]">Loading categories…</p>}
        {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

        {editingId !== null && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 bg-white border border-[#dbe0d9] rounded-[16px] p-6">
            <ErrorSummary {...form.summary} />
            <FormField
              label="Name"
              {...form.field("name")}
              value={values.name}
              onChange={(e) => setValues((f) => ({ ...f, name: e.target.value }))}
            />
            <FormField
              label="Slug"
              {...form.field("slug")}
              value={values.slug}
              onChange={(e) => setValues((f) => ({ ...f, slug: e.target.value }))}
              hint="lowercase-hyphenated, e.g. home-repair"
            />
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={form.submitting}
                className="bg-[#2c4a34] rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60"
              >
                {form.submitting ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="border border-[#dbe0d9] rounded-[8px] px-6 py-[10px] font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col gap-2">
          {categories?.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-4 bg-white border border-[#dbe0d9] rounded-[12px] px-4 py-3"
            >
              <div>
                <p className="font-display font-bold text-[14px] text-[#253022]">{c.name}</p>
                <p className="font-body text-[12px] text-[#b7a78c]">{c.slug}</p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => startEdit(c)}
                  className="font-display font-bold text-[11px] text-[#596155] uppercase hover:text-[#253022] transition-colors cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  className="font-display font-bold text-[11px] text-[#b7a78c] uppercase hover:text-red-600 transition-colors cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {confirm.dialog}
    </div>
  );
}
