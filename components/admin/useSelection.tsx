"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * Which rows of a list are ticked. The selection is always narrowed to the rows that are
 * still listed, so a refetch (e.g. after sending) can't leave a hidden row selected.
 */
export function useSelection<K extends string | number>(available: readonly K[]) {
  const [ticked, setTicked] = useState<ReadonlySet<K>>(() => new Set());
  const selected = available.filter((key) => ticked.has(key));
  const allSelected = available.length > 0 && selected.length === available.length;

  const toggle = useCallback((key: K, on: boolean) => {
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const setAll = useCallback((on: boolean) => setTicked(on ? new Set(available) : new Set()), [available]);
  const clear = useCallback(() => setTicked(new Set()), []);

  return {
    selected,
    isSelected: (key: K) => ticked.has(key),
    allSelected,
    someSelected: selected.length > 0 && !allSelected,
    toggle,
    setAll,
    clear,
  };
}

/** "Select all (12)", showing a dash when only some are ticked. */
export function SelectAllCheckbox({
  total,
  allSelected,
  someSelected,
  onChange,
  disabled = false,
}: {
  total: number;
  allSelected: boolean;
  someSelected: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  // `indeterminate` can only be set from script, not as an attribute.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = someSelected;
  }, [someSelected]);

  return (
    <div className="flex items-center gap-2">
      <input
        ref={ref}
        id={id}
        type="checkbox"
        checked={allSelected}
        disabled={disabled || total === 0}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[#2c4a34] cursor-pointer"
      />
      <label htmlFor={id} className="font-body text-[13px] text-[#423926] cursor-pointer">
        Select all ({total})
      </label>
    </div>
  );
}

/** A row's checkbox. The label names the row, since "Select" alone is meaningless out of context. */
export function RowCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 accent-[#2c4a34] cursor-pointer"
    />
  );
}
