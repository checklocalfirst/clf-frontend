"use client";

import Link from "next/link";
import Banner from "@/components/admin/look/Banner";
import { useState } from "react";
import { getMyHours, getWeek, KIND_LABELS, WHERE_LABELS, type Visit } from "@/lib/team/appointments";
import { formatTime12h } from "@/lib/hours";
import { addDays, formatDay, weekDays } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import { weekLabel } from "@/lib/visits";
import { linkClass, LoadError } from "../social/shared";
import MyDaysOff from "./MyDaysOff";
import MyHoursForm from "./MyHoursForm";
import VisitPanel from "./VisitPanel";

const TABS = { week: "This week", hours: "My hours", off: "My days off" } as const;
type Tab = keyof typeof TABS;
const stepButton = "border border-[#9ca889] rounded-full px-4 py-1.5 font-body text-[13px] text-[#2c4a34] bg-white cursor-pointer hover:border-[#2c4a34]";

export default function AppointmentsView() {
  const [tab, setTab] = useState<Tab>("week");
  return (
    <div className="flex flex-col gap-6">
      <Banner compact title="Appointments" script="The best part is meeting them." photos={["/membership/mane-collective-chair.jpg"]} photoPosition="50% 25%">
        <p className="font-body text-[15px]">
          Everyone&apos;s visits with owners, in one place. Owners book at{" "}
          <Link href="/visit" className="underline hover:no-underline">
            our booking page
          </Link>
          .
        </p>
      </Banner>
      <div role="group" aria-label="Appointments" className="flex flex-wrap gap-2">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full border px-6 py-3 font-body font-semibold text-[14px] cursor-pointer transition-colors ${
              tab === key ? "bg-[#2c4a34] border-[#2c4a34] text-white" : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#2c4a34]"
            }`}
          >
            {TABS[key]}
          </button>
        ))}
      </div>
      {tab === "week" ? <Week openHours={() => setTab("hours")} /> : <Mine tab={tab} />}
    </div>
  );
}

/** My hours and My days off share one load. */
function Mine({ tab }: { tab: "hours" | "off" }) {
  const { data, error, refetch, setData } = useApiResource(getMyHours);
  if (error && !data) return <LoadError message={error} retry={refetch} />;
  if (!data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
  return tab === "hours" ? <MyHoursForm saved={data} onSaved={setData} /> : <MyDaysOff days={data.time_off} reload={refetch} />;
}

function Week({ openHours }: { openHours: () => void }) {
  const [week, setWeek] = useState<string>();
  const [openId, setOpenId] = useState<number | null>(null);
  const { data, error, loading, refetch } = useApiResource((token) => getWeek(token, week), [week]);

  if (error && !data) return <LoadError message={error} retry={refetch} />;
  if (!data) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;

  const hasSomething = (day: string) => data.visits.some((visit) => visit.date === day);
  const days = weekDays(data.week).filter((day, index) => index < 5 || hasSomething(day));
  const open = data.visits.find((visit) => visit.id === openId);
  const go = (next: string | undefined) => {
    setOpenId(null);
    setWeek(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {!data.i_take_visits && (
        <p className="bg-[#faf6e9] border border-[#e6dcc0] rounded-[10px] px-4 py-3 font-body text-[14px] text-[#423926]">
          Owners can&apos;t book you yet.{" "}
          <button type="button" onClick={openHours} className={`${linkClass} cursor-pointer`}>
            Add your hours
          </button>{" "}
          to start taking visits.
        </p>
      )}
      {error && <LoadError message={error} retry={refetch} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={stepButton} onClick={() => go(addDays(data.week, -7))}>
          ‹ Earlier
        </button>
        <p aria-live="polite" className="font-display font-bold text-[15px] text-[#423926]">
          {weekLabel(data.week, days.at(-1))}
        </p>
        <button type="button" className={stepButton} onClick={() => go(addDays(data.week, 7))}>
          Next week ›
        </button>
        {data.week !== data.this_week && (
          <button type="button" className={`${linkClass} font-body text-[13px] cursor-pointer`} onClick={() => go(undefined)}>
            Back to this week
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 gap-2 ${days.length > 5 ? "xl:grid-cols-7" : "lg:grid-cols-5"} ${loading ? "opacity-60" : ""}`}>
        {days.map((day) => {
          const visits = data.visits.filter((visit) => visit.date === day);
          const off = data.days_off.filter((entry) => entry.date === day);
          return (
            <section key={day} aria-label={formatDay(day)} className="bg-white border border-[#dbe0d9] rounded-[16px] p-4 flex flex-col gap-2 lg:min-h-[240px]">
              <h3 className="font-display font-bold text-[14px] text-[#423926]">{formatDay(day)}</h3>
              {visits.map((visit) => (
                <VisitCard key={visit.id} visit={visit} open={visit.id === openId} onOpen={() => setOpenId(visit.id === openId ? null : visit.id)} />
              ))}
              {off.length > 0 && <p className="font-body text-[13px] text-[#596155]">Day off: {off.map((entry) => entry.name).join(", ")}</p>}
              {visits.length === 0 && off.length === 0 && <p className="font-body text-[13px] text-[#596155]">Nothing booked</p>}
            </section>
          );
        })}
      </div>

      {open && <VisitPanel key={open.id} id={open.id} onChanged={refetch} onClose={() => setOpenId(null)} />}
      {data.not_taking_visits.length > 0 && <p className="font-body text-[13px] text-[#596155]">Not taking visits yet: {data.not_taking_visits.join(", ")}. They need to add their own hours.</p>}
    </div>
  );
}

function VisitCard({ visit, open, onOpen }: { visit: Visit; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onOpen}
      className={`text-left rounded-[8px] border p-2.5 font-body text-[13px] text-[#423926] flex flex-col cursor-pointer break-words transition-colors hover:border-[#2c4a34] ${
        visit.kind === "setup" ? "bg-[#faf6e9]" : "bg-[#e9ece7]"
      } ${open ? "border-[#2c4a34]" : "border-[#dbe0d9]"}`}
    >
      <strong>
        {formatTime12h(visit.start)} {visit.staff}
        {visit.is_mine && " (you)"}
      </strong>
      <span>{KIND_LABELS[visit.kind]}</span>
      <span>{visit.business_name}</span>
      <span>{WHERE_LABELS[visit.place]}</span>
      {visit.status === "done" && <span className="font-semibold text-[#2c4a34]">✓ Happened</span>}
    </button>
  );
}
