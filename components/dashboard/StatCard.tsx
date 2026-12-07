/** A labelled number or word on a dashboard overview ("Status: In review"). */
export default function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  // Two to a row on a phone: a smaller value and padding there, and long words wrap
  // inside the card ("Not submitted") instead of running out of it.
  return (
    <div className="min-w-0 bg-white border border-[#dbe0d9] rounded-[16px] p-4 sm:p-6 flex flex-col gap-2">
      <p className="font-display font-bold text-[12px] text-[#b7a78c] uppercase tracking-widest">{label}</p>
      <p className="font-display font-bold text-[24px] leading-tight sm:text-[32px] text-[#253022] [overflow-wrap:anywhere]">
        {value}
      </p>
      {hint && <p className="font-body text-[12px] text-[#596155]">{hint}</p>}
    </div>
  );
}
