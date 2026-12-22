import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";

/**
 * A large tappable option ("I own a local business", a plan). It is a toggle button
 * (aria-pressed) inside a role="group", so it works with a keyboard and reads as selected.
 */
export default function ChoiceCard({
  selected,
  onSelect,
  title,
  detail,
  points,
  aside,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  detail?: string;
  /** What the option includes, one short line each. */
  points?: readonly string[];
  /** Right-hand text, e.g. a price. */
  aside?: ReactNode;
}) {
  const id = useId();
  return (
    <button
      type="button"
      aria-pressed={selected}
      // With a list inside, the name stays short (title and price) and the list is the description.
      aria-labelledby={points ? `${id}-name` : undefined}
      aria-describedby={points ? `${id}-about` : undefined}
      onClick={onSelect}
      className={`w-full text-left rounded-[12px] border-2 px-5 py-4 transition-colors cursor-pointer flex flex-col gap-1 ${
        selected ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white hover:border-[#b7a78c]"
      }`}
    >
      <span id={`${id}-name`} className="flex items-baseline justify-between gap-3">
        <span className="font-display font-bold text-[16px] text-[#423926]">{title}</span>
        {aside && <span className="font-display font-bold text-[15px] text-[#423926] whitespace-nowrap">{aside}</span>}
      </span>
      {(detail || points) && (
        <span id={`${id}-about`} className="flex flex-col gap-2">
          {detail && <span className="font-body text-[13px] text-[#596155]">{detail}</span>}
          {points?.map((point) => (
            <span key={point} className="flex items-start gap-2 font-body text-[14px] leading-[1.45] text-[#423926]">
              <Check aria-hidden="true" size={16} strokeWidth={2.5} className="mt-[2px] shrink-0 text-[#2c4a34]" />
              {point}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
