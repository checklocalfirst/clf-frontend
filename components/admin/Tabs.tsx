"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
  /** Shown after the label, e.g. "Incomplete listings (12)". Omitted when null or undefined. */
  count?: number | null;
}

/**
 * Accessible tabs (WAI-ARIA tabs pattern): arrow keys, Home and End move between tabs,
 * and only the selected tab is in the Tab order. Renders the active panel's content only.
 */
export default function Tabs({
  label,
  tabs,
  active,
  onChange,
  children,
}: {
  /** What the tabs are for, read by screen readers. */
  label: string;
  tabs: readonly TabItem[];
  active: string;
  onChange: (id: string) => void;
  /** The active tab's content. */
  children: ReactNode;
}) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    const id = tabs[next].id;
    onChange(id);
    buttons.current.get(id)?.focus();
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-[#dbe0d9]">
        {tabs.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                if (el) buttons.current.set(tab.id, el);
                else buttons.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 font-display text-[12px] font-bold uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2c4a34] ${
                selected ? "border-[#2c4a34] text-[#253022]" : "border-transparent text-[#596155] hover:text-[#253022]"
              }`}
            >
              {tab.label}
              {tab.count != null && <span className="ml-1 tabular-nums">({tab.count})</span>}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0} className="outline-none">
        {children}
      </div>
    </div>
  );
}
