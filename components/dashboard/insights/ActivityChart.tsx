"use client";

import { useState } from "react";
import { niceCeil, toBars, type Bar, type InsightDay } from "@/lib/insights";

/** Green and gold, checked to be easy to tell apart, colorblind or not. Each also has its own chart and name. */
export const VIEWS_COLOR = "#23744a";
export const STEPS_COLOR = "#d9822b";

const text = "font-body text-[14px] text-[#596155]";
export const count = (n: number, one: string) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;

/**
 * Views over time with next steps under them: two charts on the same dates, so nothing has to
 * be matched to a key by color (Tessa, 2027-01-01: the pink and orange lines mixed up). Point
 * at or tap a column to read it in the line above; the table has every number.
 */
export default function ActivityChart({ days }: { days: readonly InsightDay[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const bars = toBars(days);
  const per = bars.length === days.length ? "day" : days.length <= 100 ? "week" : "month";
  const busiest = bars.reduce((best, bar) => (bar.views > best.views ? bar : best), bars[0]);
  const shown = picked === null ? null : bars[picked];

  return (
    <div className="flex flex-col gap-5">
      <p className={text} data-readout="">
        {shown ? (
          <>
            <strong className="font-semibold text-[#253022]">{shown.title}:</strong> {count(shown.views, "view")}, {count(shown.actions, "next step")}
          </>
        ) : (
          <>
            Busiest {per}: <strong className="font-semibold text-[#253022]">{busiest.title}</strong>, with {count(busiest.views, "view")}
          </>
        )}
      </p>
      <div onPointerLeave={() => setPicked(null)} className="flex flex-col gap-5">
        <Columns name="Views" color={VIEWS_COLOR} bars={bars} value="views" height={170} picked={picked} pick={setPicked} />
        <Columns name="Next steps" color={STEPS_COLOR} bars={bars} value="actions" height={90} picked={picked} pick={setPicked} labels />
      </div>
      <details>
        <summary className={`${text} w-fit cursor-pointer underline`}>See the numbers as a table</summary>
        <table className="mt-3 w-full max-w-[520px] border-collapse text-left">
          <thead>
            <tr className={text}>
              <th className="py-2 pr-4 font-semibold capitalize">{per}</th>
              <th className="py-2 pr-4 text-right font-semibold">Views</th>
              <th className="py-2 text-right font-semibold">Next steps</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.title} className="border-t border-[#ecece6] font-body text-[14px] text-[#423926]">
                <td className="py-2 pr-4">{bar.title}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{bar.views.toLocaleString()}</td>
                <td className="py-2 text-right tabular-nums">{bar.actions.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function Columns({ name, color, bars, value, height, picked, pick, labels = false }: {
  name: string;
  color: string;
  bars: readonly Bar[];
  value: "views" | "actions";
  height: number;
  picked: number | null;
  pick: (index: number) => void;
  /** Dates under the columns. */
  labels?: boolean;
}) {
  const top = niceCeil(Math.max(...bars.map((bar) => bar[value])));
  // About four dates fit on a phone. Counted back from the last column, so today is named.
  const step = Math.ceil(bars.length / 4);
  const named = (i: number) => (bars.length - 1 - i) % step === 0;

  return (
    <div aria-hidden="true">
      <p className="mb-3 flex items-center gap-2 font-body text-[14px] font-semibold text-[#253022]">
        <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: color }} />
        {name}
      </p>
      <div className="flex gap-3">
        <div className="relative w-7 flex-shrink-0 text-right font-body text-[12px] tabular-nums text-[#596155]" style={{ height }}>
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick.toLocaleString()}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {[top, top / 2, 0].map((tick) => (
              <span key={tick} className="absolute inset-x-0 h-px bg-[#e6e6df]" style={{ bottom: `${(tick / top) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex">
              {bars.map((bar, i) => (
                <div
                  key={bar.title}
                  onPointerEnter={() => pick(i)}
                  onPointerDown={() => pick(i)}
                  className={`flex h-full min-w-0 flex-1 items-end justify-center px-px ${picked === i ? "bg-[#253022]/5" : ""}`}
                >
                  <span className="w-full max-w-[24px] rounded-t-[4px]" style={{ height: `${(bar[value] / top) * 100}%`, backgroundColor: color }} />
                </div>
              ))}
            </div>
          </div>
          {labels && (
            <div className="mt-2 flex h-5">
              {bars.map((bar, i) => (
                <span key={bar.title} className="relative min-w-0 flex-1">
                  {named(i) && (
                    <span className={`absolute whitespace-nowrap font-body text-[12px] leading-none text-[#596155] ${i === bars.length - 1 && bars.length > 12 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                      {bar.label}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
