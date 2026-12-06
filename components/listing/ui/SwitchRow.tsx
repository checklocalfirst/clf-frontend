"use client";

import Toggle from "@/components/dashboard/Toggle";

/**
 * "Show phone on listing" with a switch. The whole row is a <label>, so tapping the words
 * flips the switch too (a bigger target on phones).
 */
export default function SwitchRow({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer select-none">
      <span className="flex flex-col gap-1">
        <span className="font-body text-[14px] text-[#423926]">{label}</span>
        {detail && <span className="font-body text-[12px] text-[#596155]">{detail}</span>}
      </span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </label>
  );
}
