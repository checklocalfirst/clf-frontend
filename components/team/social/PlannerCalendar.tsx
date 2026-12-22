"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { useApiResource } from "@/lib/useApiResource";
import {
  addDays,
  addMonths,
  featuredIn,
  FEATURES_PER_WEEK,
  FORMAT_LABELS,
  formatDay,
  formatLongDay,
  formatMonth,
  formatWeek,
  KIND_LABELS,
  listPosts,
  mondayOf,
  monthWeeks,
  STATUS_LABELS,
  suggestedSlot,
  todayInReno,
  weekDays,
  type Slot,
  type SocialBusiness,
  type SocialPost,
} from "@/lib/team/socialPlanner";
import { linkClass, LoadError, PLANNER_PATH, primaryButton, STATUS_COLORS, Thumb, timeLabel } from "./shared";

const sectionTitle = "font-display font-bold text-[18px] text-[#423926]";
const BUSINESSES_SHOWN = 6;

/** The planner's front page: how the next two weeks look, what waits on Tessa, the month, and who to feature next. */
export default function PlannerCalendar({
  month,
  businesses,
  businessesError,
}: {
  month: string;
  businesses: SocialBusiness[] | null;
  businessesError: string | null;
}) {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const today = todayInReno();
  const thisWeek = mondayOf(today);
  const nextWeek = addDays(thisWeek, 7);
  const weeks = monthWeeks(month);
  // Its own request, so these two weeks stay put while someone looks at another month.
  const soon = useApiResource((token) => listPosts(token, thisWeek, addDays(nextWeek, 6)), [thisWeek]);
  const { data: posts, loading, error, refetch } = useApiResource(
    (token) => listPosts(token, weeks[0], addDays(weeks[weeks.length - 1], 6)),
    [month]
  );
  // The API always includes these two groups, whatever the month.
  const waiting = soon.data?.filter((post) => post.status === "ready") ?? [];
  const ideas = soon.data?.filter((post) => !post.post_date) ?? [];
  const href = (query: string) => `${PLANNER_PATH}?${query}&month=${month}`;

  return (
    <div className="flex flex-col gap-8 max-w-[1100px]">
      <div className="flex flex-col gap-2">
        <Link href="/admin/team" className="font-body text-[13px] text-[#7a6a4d] hover:text-[#423926] transition-colors w-fit">
          ← Back to Team home
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-[24px] text-[#423926]">Social media planner</h2>
          <Link href={href(`new=${today}`)} className={primaryButton}>
            Plan a post
          </Link>
        </div>
        <p className="font-body text-[15px] text-[#596155]">
          Draft posts here, and Tessa approves them before anything goes up. The planner doesn&apos;t post by itself yet:
          once a post is approved, copy it into Instagram, Facebook or Planoly, then mark it posted.
        </p>
      </div>

      {soon.error && !soon.data && <LoadError message={soon.error} retry={soon.refetch} />}
      {soon.data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <WeekCard title="This week" monday={thisWeek} posts={soon.data} />
          <WeekCard title="Next week" monday={nextWeek} posts={soon.data} />
        </div>
      )}

      {waiting.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className={sectionTitle}>
              Ready for Tessa <span className="text-[#7a6a4d]">({waiting.length})</span>
            </h3>
            <p className="font-body text-[13px] text-[#596155]">
              {isAdmin ? "Open one to read it, then approve it or ask for changes." : "Waiting for Tessa to approve."}
            </p>
          </div>
          <PostList posts={waiting} href={href} />
        </section>
      )}

      <section className="flex flex-col gap-4" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className={sectionTitle}>{formatMonth(month)}</h3>
          <nav aria-label="Month" className="flex gap-4 font-body text-[14px]">
            <Link href={`${PLANNER_PATH}?month=${addMonths(month, -1)}`} scroll={false} className={linkClass}>
              ← {formatMonth(addMonths(month, -1)).split(" ")[0]}
            </Link>
            {month !== today.slice(0, 7) && (
              <Link href={PLANNER_PATH} scroll={false} className={linkClass}>
                Today
              </Link>
            )}
            <Link href={`${PLANNER_PATH}?month=${addMonths(month, 1)}`} scroll={false} className={linkClass}>
              {formatMonth(addMonths(month, 1)).split(" ")[0]} →
            </Link>
          </nav>
        </div>
        {error && <LoadError message={error} retry={refetch} />}
        {!posts && loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
        {posts && weeks.map((monday) => <Week key={monday} monday={monday} posts={posts} today={today} href={href} />)}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className={sectionTitle}>Ideas with no date yet</h3>
          <Link href={href("new=idea")} className={`${linkClass} font-body text-[14px]`}>
            Save an idea
          </Link>
        </div>
        {ideas.length > 0 ? (
          <PostList posts={ideas} href={href} />
        ) : (
          <p className="font-body text-[14px] text-[#596155]">None saved.</p>
        )}
      </section>

      <FeatureNext businesses={businesses} error={businessesError} today={today} href={href} />
    </div>
  );
}

/** "1 of 2 businesses" until the week's goal is met, then just how many. */
const featureCount = (count: number) => (count > FEATURES_PER_WEEK ? `${count} businesses` : `${count} of ${FEATURES_PER_WEEK} businesses`);

function WeekCard({ title, monday, posts }: { title: string; monday: string; posts: SocialPost[] }) {
  const featured = featuredIn(posts, monday);
  const missing = FEATURES_PER_WEEK - featured.length;
  const planned = posts.filter((post) => post.post_date && mondayOf(post.post_date) === monday).length;
  return (
    <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-5 flex flex-col gap-1">
      <h3 className="font-display font-bold text-[13px] uppercase tracking-wide text-[#7a6a4d]">
        {title}, {formatWeek(monday)}
      </h3>
      <p className="font-display font-bold text-[20px] text-[#423926]">
        {featureCount(featured.length)} featured
      </p>
      <p className="font-body text-[14px] text-[#596155]">
        {featured.length > 0 ? `${featured.map(({ name }) => name.trim()).join(", ")}. ` : ""}
        {missing > 0 ? `${missing} more to plan.` : "The goal is met."} {planned} {planned === 1 ? "post" : "posts"} in all.
      </p>
    </div>
  );
}

function PostList({ posts, href }: { posts: SocialPost[]; href: (query: string) => string }) {
  return (
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {posts.map((post) => (
        <li key={post.id} className="relative bg-white border border-[#dbe0d9] hover:border-[#9ca889] rounded-[12px] p-3 flex gap-3 transition-colors">
          <Thumb url={post.photos[0]?.url} size={64} />
          <div className="min-w-0 flex flex-col gap-1">
            <Link href={href(`post=${post.id}`)} className="font-display font-bold text-[15px] text-[#423926] after:absolute after:inset-0 hover:underline">
              {post.title}
            </Link>
            <span className="font-body text-[13px] text-[#596155]">
              {[post.post_date && `${formatDay(post.post_date)}, ${timeLabel(post)}`, FORMAT_LABELS[post.format], post.created_by && `by ${post.created_by}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {post.caption && <span className="font-body text-[13px] text-[#596155] line-clamp-1">{post.caption}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Week({ monday, posts, today, href }: { monday: string; posts: SocialPost[]; today: string; href: (query: string) => string }) {
  const days = weekDays(monday);
  const count = featuredIn(posts, monday).length;
  const met = count >= FEATURES_PER_WEEK;
  const over = days[6] < today;
  return (
    <div className="bg-white border border-[#dbe0d9] rounded-[12px] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#f4f3ee]">
        <h4 className="font-display font-bold text-[13px] text-[#423926]">{formatWeek(monday)}</h4>
        <span className={`rounded-full px-3 py-[1px] font-body text-[12px] ${met ? "bg-[#2c4a34] text-white" : over ? "text-[#596155]" : "bg-[#f9dca4] text-[#423926]"}`}>
          {featureCount(count)}
        </span>
      </div>
      {/* A past week with nothing in it is just its heading. */}
      <ul className={`grid-cols-1 md:grid-cols-7 md:divide-x divide-[#dbe0d9] ${over && !posts.some(({ post_date }) => post_date && days.includes(post_date)) ? "hidden" : "grid"}`}>
        {days.map((day) => {
          const planned = posts.filter((post) => post.post_date === day);
          const slot = suggestedSlot(day, posts, today);
          const isToday = day === today;
          return (
            <li
              key={day}
              // On a phone the days stack, so a day with nothing on it is left out.
              className={`${planned.length === 0 && !slot && !isToday ? "hidden md:flex" : "flex"} flex-col gap-2 min-w-0 p-2 md:min-h-[112px] border-t border-[#dbe0d9] ${isToday ? "bg-[#faf6e9]" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-body text-[12px] ${isToday ? "font-bold text-[#2c4a34]" : "text-[#596155]"}`}>
                  {formatDay(day)}
                  {isToday && <span className="md:sr-only"> (today)</span>}
                </span>
                {day >= today && (
                  <Link
                    href={href(`new=${day}`)}
                    aria-label={`Plan a post for ${formatLongDay(day)}`}
                    className="w-6 h-6 flex items-center justify-center rounded-full font-body text-[16px] leading-none text-[#2c4a34] hover:bg-[#e8ebe6]"
                  >
                    +
                  </Link>
                )}
              </div>
              {planned.map((post) => (
                <CalendarPost key={post.id} post={post} late={day < today && post.status !== "posted"} href={href(`post=${post.id}`)} />
              ))}
              {slot && <OpenSlot day={day} slot={slot} href={href} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CalendarPost({ post, late, href }: { post: SocialPost; late: boolean; href: string }) {
  return (
    <Link href={href} className={`flex md:flex-col gap-2 md:gap-1 rounded-[8px] p-2 hover:ring-1 hover:ring-[#2c4a34] ${STATUS_COLORS[post.status]}`}>
      <span className="font-body text-[12px] font-semibold leading-tight break-words line-clamp-3">{post.business?.name.trim() ?? post.title}</span>
      <span className="font-body text-[11px] leading-tight">
        {timeLabel(post)}
        <span className="block">{post.business && post.format !== "reel" && post.format !== "story" ? KIND_LABELS[post.kind] : FORMAT_LABELS[post.format]}</span>
      </span>
      <span className="font-body text-[11px] font-semibold leading-tight ml-auto md:ml-0 whitespace-nowrap md:whitespace-normal">
        {late ? "Not marked posted" : post.status === "draft" && post.review_note ? "Changes asked" : STATUS_LABELS[post.status]}
      </span>
    </Link>
  );
}

function OpenSlot({ day, slot, href }: { day: string; slot: Slot; href: (query: string) => string }) {
  return (
    <Link
      href={href(`new=${day}&kind=${slot.kind}&format=${slot.format}&time=${slot.time}`)}
      aria-label={`Plan this: ${slot.label}, ${formatLongDay(day)} at ${formatTime12h(slot.time)}`}
      className="rounded-[8px] border border-dashed border-[#b7a78c] p-2 font-body text-[12px] leading-tight text-[#7a6a4d] hover:border-[#2c4a34] hover:text-[#2c4a34]"
    >
      {slot.label}
      <span className="block text-[11px]">{formatTime12h(slot.time)}</span>
    </Link>
  );
}

function lastFeatured(business: SocialBusiness, today: string): string {
  if (!business.last_featured) return "Not featured in the planner yet";
  return business.last_featured >= today ? `Planned for ${formatDay(business.last_featured)}` : `Last featured ${formatDay(business.last_featured)}`;
}

/** Live businesses, longest since a feature first (the API's order). */
function FeatureNext({
  businesses,
  error,
  today,
  href,
}: {
  businesses: SocialBusiness[] | null;
  error: string | null;
  today: string;
  href: (query: string) => string;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? businesses : businesses?.slice(0, BUSINESSES_SHOWN);
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className={sectionTitle}>Who to feature next</h3>
        <p className="font-body text-[13px] text-[#596155]">
          Live businesses, starting with the ones we haven&apos;t featured or featured longest ago. It only knows about posts
          planned here, not older Instagram posts.
        </p>
      </div>
      {error && !businesses && <p className="font-body text-[14px] text-red-600">{error}</p>}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {shown?.map((business) => (
          <li key={business.id} className="relative bg-white border border-[#dbe0d9] hover:border-[#9ca889] rounded-[12px] p-3 flex gap-3 transition-colors">
            <Thumb url={business.photos.find((photo) => photo.type === "listing")?.url ?? business.photos[0]?.url} size={56} />
            <div className="min-w-0 flex flex-col">
              <Link
                href={href(`new=idea&business=${business.id}`)}
                aria-label={`Plan a feature for ${business.name.trim()}`}
                className="font-display font-bold text-[14px] text-[#423926] after:absolute after:inset-0 hover:underline"
              >
                {business.name}
              </Link>
              <span className="font-body text-[12px] text-[#596155]">{lastFeatured(business, today)}</span>
              {business.premium && <span className="font-body text-[12px] text-[#7a6a4d]">Premium member</span>}
            </div>
          </li>
        ))}
      </ul>
      {businesses && businesses.length > BUSINESSES_SHOWN && (
        <button type="button" onClick={() => setAll((value) => !value)} className={`${linkClass} font-body text-[14px] self-start cursor-pointer`}>
          {all ? "Show fewer" : `Show all ${businesses.length}`}
        </button>
      )}
    </section>
  );
}
