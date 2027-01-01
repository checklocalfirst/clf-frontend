const PERIODS = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year" },
] as const;

/** How far back a page about searches looks. */
export default function PeriodButtons({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <div className="flex gap-2" role="group" aria-label="Time range">
      {PERIODS.map((period) => (
        <button
          key={period.days}
          type="button"
          onClick={() => onChange(period.days)}
          aria-pressed={days === period.days}
          className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] transition-colors cursor-pointer ${
            days === period.days
              ? "bg-[#2c4a34] border-[#2c4a34] text-white"
              : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
          }`}
        >
          {period.label}
        </button>
      ))}
    </div>
  );
}
