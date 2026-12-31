"use client";

import { CalendarDays, CircleCheck, MessageSquare, SquareKanban, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useNeedsAttention } from "@/components/admin/NeedsAttentionProvider";
import { LoadError, primaryButton, secondaryButton } from "@/components/team/social/shared";
import { TEAM_HOME } from "@/lib/accountAreas";
import { reviewsPending } from "@/lib/admin/needsAttention";
import { formatTime12h } from "@/lib/hours";
import { getWeek, type Visit } from "@/lib/team/appointments";
import { getBoardCounts, onBoardChanged } from "@/lib/team/messageBoard";
import { formatDay, renoClock } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";

interface Item {
  icon: LucideIcon;
  title: string;
  about: string;
  action: string;
  href: string;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** This week's booked visits that haven't started yet, soonest first. `clock` is Reno's, "2026-12-30 09:05". */
export function visitsAhead(visits: readonly Visit[], clock: string): Visit[] {
  const starts = (visit: Visit) => `${visit.date} ${visit.start}`;
  return visits.filter((visit) => visit.status === "booked" && starts(visit) >= clock).sort((a, b) => starts(a).localeCompare(starts(b)));
}

/** Admins: listings, photos and edits to approve come first. */
export function AdminWaiting() {
  // The same request as the menu's number, not a second one.
  const { data, error, refetch } = useNeedsAttention();
  const pending = data ? reviewsPending(data) : 0;
  const approve: Item[] = pending > 0
    ? [{ icon: SquareKanban, title: count(pending, "thing to approve", "things to approve"), about: "New listings, photos and suggested edits", action: "Review", href: `${TEAM_HOME}/listings?tab=approve` }]
    : [];
  return <WaitingList first={approve} ready={data !== null} error={error} retry={refetch} />;
}

export function TeamWaiting() {
  return <WaitingList first={[]} ready error={null} />;
}

function WaitingList({ first, ready, error, retry }: { first: Item[]; ready: boolean; error: string | null; retry?: () => void }) {
  const board = useApiResource(getBoardCounts);
  const { refetch: reloadBoard } = board;
  useEffect(() => onBoardChanged(reloadBoard), [reloadBoard]);
  const week = useApiResource((token) => getWeek(token));

  const problem = error ?? board.error ?? week.error;
  const items = [...first];
  if (board.data) {
    const { to_read: toRead, drafts } = board.data;
    if (toRead > 0) items.push({ icon: MessageSquare, title: count(toRead, "message to read", "messages to read"), about: "From the team. Tick each one when you've read it", action: "Read", href: "#messages" });
    if (drafts > 0) items.push({ icon: MessageSquare, title: count(drafts, "write-up needs your OK", "write-ups need your OK"), about: "The team can't see them until you share them", action: "Look over", href: "#messages" });
  }
  if (week.data) {
    const [next, ...others] = visitsAhead(week.data.visits, renoClock());
    if (next) {
      items.push({
        icon: CalendarDays,
        title: count(others.length + 1, "visit coming up this week", "visits coming up this week"),
        about: `${others.length > 0 ? "Next: " : ""}${formatDay(next.date)} at ${formatTime12h(next.start)}, ${next.business_name} with ${next.staff}`,
        action: "See calendar",
        href: `${TEAM_HOME}/appointments`,
      });
    }
  }

  const loaded = ready && board.data !== null && week.data !== null;
  if (items.length === 0 && !loaded && !problem) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
  return (
    <section aria-labelledby="waiting-title" className="flex flex-col gap-3">
      <h3 id="waiting-title" className="font-body text-[16px] text-[#596155]">
        Here&apos;s what&apos;s waiting on you.
      </h3>
      {problem && (
        <LoadError
          message={`Some of this couldn't load: ${problem}`}
          retry={() => {
            retry?.();
            reloadBoard();
            week.refetch();
          }}
        />
      )}
      {(items.length > 0 || loaded) && (
        <ul className="bg-white border border-[#dbe0d9] rounded-[16px] divide-y divide-[#ecece6]">
          {items.map(({ icon: Icon, title, about, action, href }, index) => (
            <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
              <span aria-hidden className="grid size-11 flex-shrink-0 place-items-center rounded-[12px] bg-[#f3efe2] text-[#7a6a4d]">
                <Icon size={22} strokeWidth={1.8} />
              </span>
              <div className="min-w-[180px] flex-1">
                <p className="font-display font-bold text-[16px] text-[#253022]">{title}</p>
                <p className="font-body text-[14px] text-[#596155]">{about}</p>
              </div>
              <Link href={href} aria-label={`${action}: ${title}`} className={index === 0 ? primaryButton : secondaryButton}>
                {action}
              </Link>
            </li>
          ))}
          {items.length === 0 && (
            <li className="flex items-center gap-4 px-5 py-4 font-body text-[16px] text-[#253022]">
              <CircleCheck aria-hidden size={24} className="flex-shrink-0 text-[#2c4a34]" />
              Nothing. You&apos;re all caught up.
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
