import type { ReactNode } from "react";

/**
 * A large tappable option ("I own a local business", a plan). It is a toggle button
 * (aria-pressed) inside a role="group", so it works with a keyboard and reads as selected.
 */
export default function ChoiceCard({
  selected,
  onSelect,
  title,
  detail,
  aside,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  detail?: string;
  /** Right-hand text, e.g. a price. */
  aside?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`w-full text-left rounded-[12px] border-2 px-5 py-4 transition-colors cursor-pointer flex flex-col gap-1 ${
        selected ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white hover:border-[#b7a78c]"
      }`}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-display font-bold text-[16px] text-[#423926]">{title}</span>
        {aside && <span className="font-display font-bold text-[15px] text-[#423926] whitespace-nowrap">{aside}</span>}
      </span>
      {detail && <span className="font-body text-[13px] text-[#596155]">{detail}</span>}
    </button>
  );
}
