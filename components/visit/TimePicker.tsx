"use client";

import { useEffect, useState } from "react";
import SupportLink from "@/components/listing/SupportLink";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { formatTime12h } from "@/lib/hours";
import { addDays, formatLongDay } from "@/lib/team/socialPlanner";
import { getOpenTimes, weekLabel, type Slot, type VisitKind, type VisitPlace, type WeekOfTimes } from "@/lib/visits";

const stepButton =
  "whitespace-nowrap border border-[#9ca889] rounded-full px-3 sm:px-4 py-2 font-body text-[14px] text-[#2c4a34] bg-white cursor-pointer hover:border-[#2c4a34] disabled:opacity-40 disabled:cursor-default disabled:hover:border-[#9ca889]";
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

/**
 * Every open time, a week at a time, Monday to Friday (and the weekend when someone works it).
 * Starts on the first week with anything open. Give it a new `key` to load the times again.
 */
export default function TimePicker({ kind, place, picked, onPick }: { kind: VisitKind; place: VisitPlace; picked: Slot | null; onPick: (slot: Slot) => void }) {
  // The week asked for. Undefined: the first with anything open.
  const [week, setWeek] = useState<string>();
  const [tries, setTries] = useState(0);
  const asked = `${week ?? ""}:${tries}`;
  const [answer, setAnswer] = useState<{ asked: string; data: WeekOfTimes | null; error: string | null }>({ asked: "", data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    getOpenTimes(kind, place, week)
      .then((data) => {
        if (!cancelled) setAnswer({ asked, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setAnswer({ asked, data: null, error: err instanceof ApiError ? err.message : ERROR_MESSAGES.generic });
      });
    return () => {
      cancelled = true;
    };
  }, [kind, place, week, asked]);

  const loading = answer.asked !== asked;
  const { data, error } = answer;

  if (error && !loading) {
    return (
      <p role="alert" className="font-body text-[14px] text-red-700">
        {error}{" "}
        <button type="button" onClick={() => setTries((n) => n + 1)} className="underline cursor-pointer">
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <p className="font-body text-[14px] text-[#596155]">Finding open times…</p>;
  if (!data.any_open) {
    return (
      <p role="status" className="font-body text-[15px] text-[#596155]">
        Nothing is open for this right now. Try another place to meet, or <SupportLink subject="I'd like to book a visit">email us</SupportLink> and we&apos;ll find a time.
      </p>
    );
  }

  const days = data.days.filter((day, index) => index < 5 || day.times.length > 0);
  const empty = days.every((day) => day.times.length === 0);
  return (
    <div className="flex flex-col gap-4" aria-busy={loading}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className={stepButton} disabled={loading || !data.has_earlier} onClick={() => setWeek(addDays(data.week, -7))}>
          ‹ Earlier
        </button>
        <p aria-live="polite" className="font-display font-bold text-[15px] text-[#423926] text-center">
          {weekLabel(data.week, days.at(-1)?.date)}
        </p>
        <button type="button" className={stepButton} disabled={loading || !data.has_later} onClick={() => setWeek(addDays(data.week, 7))}>
          Next week ›
        </button>
      </div>

      {empty ? (
        <p className="font-body text-[15px] text-[#596155]">
          Nothing is open this week.{" "}
          {data.next_open_week && (
            <button type="button" onClick={() => setWeek(data.next_open_week ?? undefined)} className="underline text-[#2c4a34] cursor-pointer">
              Go to the next open week
            </button>
          )}
        </p>
      ) : (
        <div className={`grid gap-1.5 sm:gap-2 ${loading ? "opacity-50" : ""}`} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map(({ date, times }) => (
            <div key={date} role="group" aria-label={formatLongDay(date)} className="flex flex-col gap-2">
              <p aria-hidden className="font-display font-bold text-[13px] text-[#423926] text-center leading-tight">
                {weekday.format(new Date(date))}
                <br />
                {Number(date.slice(8))}
              </p>
              {times.map((time) => {
                const isPicked = picked?.date === date && picked.time === time;
                return (
                  <button
                    key={time}
                    type="button"
                    disabled={loading}
                    aria-pressed={isPicked}
                    aria-label={`${formatLongDay(date)} at ${formatTime12h(time)}`}
                    onClick={() => onPick({ date, time })}
                    className={`h-[44px] rounded-[8px] border font-body text-[14px] cursor-pointer transition-colors ${
                      isPicked ? "bg-[#2c4a34] border-[#2c4a34] text-white font-semibold" : "bg-white border-[#9ca889] text-[#423926] hover:border-[#2c4a34]"
                    }`}
                  >
                    {formatTime12h(time).split(" ")[0]}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
      <p className="font-body text-[13px] text-[#596155]">Times are Reno time.</p>
    </div>
  );
}
