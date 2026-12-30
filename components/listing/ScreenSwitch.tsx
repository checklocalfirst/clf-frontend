"use client";

import type { FrameScreen } from "./ListingFrame";

const SCREENS: { value: FrameScreen; label: string }[] = [
  { value: "computer", label: "Computer" },
  { value: "phone", label: "Phone" },
];

/** Shows a listing as a computer or a phone does. */
export default function ScreenSwitch({ screen, onChange }: { screen: FrameScreen; onChange: (screen: FrameScreen) => void }) {
  return (
    <div role="group" aria-label="Screen" className="flex overflow-hidden rounded-[8px] border border-[#dbe0d9]">
      {SCREENS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={screen === value}
          onClick={() => onChange(value)}
          className={`px-3 py-[5px] font-display text-[11px] font-bold uppercase transition-colors cursor-pointer ${
            screen === value ? "bg-[#2c4a34] text-white" : "bg-white text-[#596155] hover:text-[#253022]"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
