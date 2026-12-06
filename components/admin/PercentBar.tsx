/** A small completeness bar with the number beside it (the number is what screen readers get). */
export default function PercentBar({ percent }: { percent: number }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-[#efe9dc]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#2c4a34]" style={{ width: `${value}%` }} />
      </div>
      <span className="font-body text-[12px] tabular-nums text-[#423926]">{value}%</span>
    </div>
  );
}
