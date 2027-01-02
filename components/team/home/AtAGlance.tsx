"use client";

import { Footprints, Heart, Smile, Star, Store, type LucideIcon } from "lucide-react";
import { IconBadge } from "@/components/admin/look/cards";
import { lookTitle, type Tone } from "@/components/admin/look/styles";
import { LoadError } from "@/components/team/social/shared";
import type { AdminStats, NewSignups } from "@/lib/admin/stats";

const quiet = "font-body text-[14px] text-[#596155]";

const some = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString()} ${count === 1 ? one : many}`;
export const total = ({ businesses, members, freeAccounts }: NewSignups) => businesses + members + freeAccounts;

/** "1 business and 2 free accounts" */
function whoIsNew({ businesses, members, freeAccounts }: NewSignups): string {
  const parts = [
    businesses && some(businesses, "business", "businesses"),
    members && some(members, "local member"),
    freeAccounts && some(freeAccounts, "free account"),
  ].filter((part): part is string => Boolean(part));
  return new Intl.ListFormat("en", { type: "conjunction" }).format(parts);
}

/** What to say about new sign-ups: the last day's, or the week's when the day was quiet. */
export function whatsNew({ newLastDay: day, newLastWeek: week }: Pick<AdminStats, "newLastDay" | "newLastWeek">): { title: string; detail: string } {
  if (total(day)) return { title: `${total(day).toLocaleString()} new in the last day`, detail: `${whoIsNew(day)}. ${total(week).toLocaleString()} new in the last 7 days.` };
  if (total(week)) return { title: `${total(week).toLocaleString()} new in the last 7 days`, detail: `${whoIsNew(week)}. None in the last day.` };
  return { title: "No one new in the last 7 days", detail: "New businesses, local members and free accounts show here." };
}

/** The admin's quick numbers: businesses by plan, members, free accounts, visits, and who's new. */
export default function AtAGlance({ data, loading, error, refetch }: { data: AdminStats | null; loading: boolean; error: string | null; refetch: () => void }) {
  return (
    <section aria-labelledby="glance-title" className="flex flex-col gap-4">
      <h3 id="glance-title" className={lookTitle}>
        How We&apos;re Growing
      </h3>
      {error && <LoadError message={error} retry={refetch} />}
      {loading && !data && <p className={quiet}>Loading…</p>}
      {data && <Numbers stats={data} />}
    </section>
  );
}

function Numbers({ stats }: { stats: AdminStats }) {
  const { businesses, members, freeAccounts, visits } = stats;
  const news = whatsNew(stats);
  return (
    <div className="overflow-hidden rounded-[22px] border border-[#ebe4d0] bg-white">
      <div className="bg-[#e3ecdc] px-5 py-3 md:px-6">
        <p className="font-display font-bold text-[16px] text-[#253022]">{news.title}</p>
        <p className="font-body text-[14px] text-[#41523d]">{news.detail}</p>
      </div>
      {/* The gaps show the grey behind them as lines between the numbers. */}
      <dl className="grid grid-cols-2 gap-px bg-[#eee7d4] xl:grid-cols-5">
        <Stat Icon={Star} tone="gold" label="Premium businesses" value={businesses.premium} note={businesses.freePremium ? `${businesses.freePremium} on free Premium` : undefined} />
        <Stat Icon={Store} tone="rust" label="Basic businesses" value={businesses.basic} note={businesses.unpaid ? `${businesses.unpaid} more haven't paid yet` : undefined} />
        <Stat Icon={Heart} tone="green" label="Local members" value={members} note="People with a membership" />
        <Stat Icon={Smile} tone="gold" label="Free accounts" value={freeAccounts} note="Signed up, no membership" />
        <Stat
          Icon={Footprints}
          tone="rust"
          className="col-span-2 xl:col-span-1"
          label="Site visits today"
          value={visits.today}
          note={visits.since ? `${visits.lastWeek.toLocaleString()} in the last 7 days` : "Counting starts with the next visitor"}
        />
      </dl>
    </div>
  );
}

function Stat({ Icon, tone, label, value, note, className = "" }: { Icon: LucideIcon; tone: Tone; label: string; value: number; note?: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-1 bg-white px-5 py-4 md:px-6 ${className}`}>
      <dt className="flex items-center gap-2 font-body font-semibold text-[14px] text-[#423926]">
        <IconBadge Icon={Icon} tone={tone} small />
        {label}
      </dt>
      <dd className="flex flex-col gap-1">
        <span className="font-display font-bold text-[24px] leading-none text-[#2c4a34] tabular-nums">{value.toLocaleString()}</span>
        {note && <span className="font-body text-[13px] text-[#596155]">{note}</span>}
      </dd>
    </div>
  );
}
