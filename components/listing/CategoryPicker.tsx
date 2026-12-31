"use client";

import FormField from "@/components/FormField";
import type { Category } from "@/lib/directory";
import ChipGroup from "./ui/ChipGroup";

/** PUT /businesses/:slug/categories accepts 1–3 (PLAN §10.2), or more for an older listing: see categoryLimit. */
export const MAX_CATEGORIES = 3;

/**
 * How many categories an owner may save. Listings made before the limit can have more:
 * the API lets them keep that many, swap one for another or drop some, but not grow
 * (checkOwnerCategoryCount). `saved` is how many the listing has now.
 */
export function categoryLimit(saved: number): number {
  return Math.max(MAX_CATEGORIES, saved);
}

/** The line under the chips: what can be picked now, given how many are picked and the limit. */
export function categoryHint(count: number, limit: number): string {
  if (count === 0) return "Choose at least one category.";
  if (limit > MAX_CATEGORIES) {
    const over = `This listing has more categories than new listings can choose (${MAX_CATEGORIES}).`;
    return count >= limit
      ? `${over} You can remove some, but not add more. To swap one, tap it to remove it, then pick another.`
      : `${over} You can remove some, but not go above the ${limit} it had.`;
  }
  return count < limit
    ? `Pick up to ${limit}.`
    : "That's the most you can pick. To swap one, tap it to remove it, then pick another.";
}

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
  const primaryId = choice.primaryId !== null && ids.includes(choice.primaryId) ? choice.primaryId : (ids[0] ?? null);
  return { ids, primaryId };
}

/**
 * Category chips (up to `limit`, three for most listings) and, once there are two or more,
 * which one shows on the listing card. Picked chips can always be tapped off; the others
 * are disabled once the limit is reached. Used by the wizard's categories step.
 */
export default function CategoryPicker({
  idPrefix,
  categories,
  value,
  onChange,
  error,
  onInput,
  limit = MAX_CATEGORIES,
  choosePrimary = true,
}: {
  idPrefix: string;
  categories: readonly Category[];
  value: CategoryChoice;
  onChange: (next: CategoryChoice) => void;
  error?: string;
  /** Runs when a category is toggled, so the form can clear `error`. */
  onInput?: () => void;
  /** categoryLimit(how many the listing has saved). */
  limit?: number;
  /** Ask which category shows on the card. Without it, it's the first one picked. */
  choosePrimary?: boolean;
}) {
  const count = value.ids.length;
  const hint = categoryHint(count, limit);
  const chosen = categories.filter((c) => value.ids.includes(c.id));

  return (
    <div className="flex flex-col gap-5">
      <ChipGroup
        id={`${idPrefix}category_ids`}
        label="Categories"
        hint={hint}
        error={error}
        onInput={onInput}
        options={categories.map((c) => ({
          value: c.id,
          label: c.name,
          badge: NEW_CATEGORY_SLUGS.has(c.slug) ? "New" : undefined,
        }))}
        selected={value.ids}
        onToggle={(id) => onChange(toggleCategory(value, id))}
        isDisabled={() => count >= limit}
      />
      {choosePrimary && (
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
      )}
    </div>
  );
}
