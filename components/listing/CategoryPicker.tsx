"use client";

import FormField from "@/components/FormField";
import type { Category } from "@/lib/directory";
import ChipGroup from "./ui/ChipGroup";

/** PUT /businesses/:slug/categories accepts 1–3 (PLAN §10.2). */
export const MAX_CATEGORIES = 3;

// Added in migration 041 for yoga and Pilates studios; flagged so owners notice it.
const NEW_CATEGORY_SLUGS = new Set(["fitness-and-movement", "fitness-movement"]);

export interface CategoryChoice {
  ids: number[];
  /** Shown on the listing card. Always one of `ids` (or null when none are chosen). */
  primaryId: number | null;
}

/** Keeps the primary category valid as chips are toggled: it defaults to the first pick. */
export function toggleCategory(choice: CategoryChoice, id: number): CategoryChoice {
  const ids = choice.ids.includes(id) ? choice.ids.filter((c) => c !== id) : [...choice.ids, id];
  const primaryId = choice.primaryId !== null && ids.includes(choice.primaryId) ? choice.primaryId : ids[0] ?? null;
  return { ids, primaryId };
}

/**
 * Category chips (up to three) and, once there are two or more, which one shows on the
 * listing card. Used by the wizard's categories step.
 */
export default function CategoryPicker({
  idPrefix,
  categories,
  value,
  onChange,
  error,
}: {
  idPrefix: string;
  categories: readonly Category[];
  value: CategoryChoice;
  onChange: (next: CategoryChoice) => void;
  error?: string;
}) {
  const count = value.ids.length;
  const hint =
    count === 0
      ? "Choose at least one category."
      : count < MAX_CATEGORIES
        ? `Pick up to ${MAX_CATEGORIES}.`
        : `That's the most you can pick. Tap one to swap it out.`;
  const chosen = categories.filter((c) => value.ids.includes(c.id));

  return (
    <div className="flex flex-col gap-5">
      <ChipGroup
        id={`${idPrefix}category_ids`}
        label="Categories"
        hint={hint}
        error={error}
        options={categories.map((c) => ({
          value: c.id,
          label: c.name,
          badge: NEW_CATEGORY_SLUGS.has(c.slug) ? "New" : undefined,
        }))}
        selected={value.ids}
        onToggle={(id) => onChange(toggleCategory(value, id))}
        isDisabled={() => count >= MAX_CATEGORIES}
      />
      <FormField
        as="select"
        label="Shown on your listing card"
        id={`${idPrefix}primary_category_id`}
        value={value.primaryId ?? ""}
        disabled={count < 2}
        hint={count < 2 ? "Pick more than one to choose which shows on your card." : undefined}
        onChange={(e) => onChange({ ...value, primaryId: Number(e.target.value) })}
      >
        {chosen.length === 0 && <option value="">None yet</option>}
        {chosen.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </FormField>
    </div>
  );
}
