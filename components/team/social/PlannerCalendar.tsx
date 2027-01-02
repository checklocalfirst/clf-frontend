"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useAuth, useToken } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import {
  addDays,
  addMonths,
  DAYS_AHEAD,
  coverOf,
  featuredIn,
  FEATURES_PER_WEEK,
  FORMAT_LABELS,
  formatDay,
  formatLabel,
  formatLongDay,
  formatMonth,
  formatWeek,
  KIND_LABELS,
  listPosts,
  mondayOf,
  monthWeeks,
  recordPastFeature,
  standardSlot,
  STATUS_LABELS,
  suggestedSlot,
  todayInReno,
  turnsAhead,
  weekDays,
  type PostFormat,
  type PostingMode,
  type PostStatus,
  type Slot,
  type SocialBusiness,
  type SocialPost,
} from "@/lib/team/socialPlanner";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, plannerHref, primaryButton, secondaryButton, sectionTitle, STATUS_COLORS, Thumb, timeLabel, turnsSoFar } from "./shared";

const UP_NEXT_SHOWN = 6;

/** How the next two weeks look, what waits on Tessa, the month, and who to feature next. */
export default function PlannerCalendar({
  month,
  businesses,
  businessesError,
  reloadBusinesses,
  posting = "off",
}: {
  posting?: PostingMode;
  month: string;
  /** In the order they're due a feature. */
  businesses: SocialBusiness[] | null;
  businessesError: string | null;
  reloadBusinesses: () => void;
}) {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const today = todayInReno();
  const thisWeek = mondayOf(today);
  const nextWeek = addDays(thisWeek, 7);
  const weeks = monthWeeks(month);
  // Its own request, so these weeks and whose turn it is stay put while someone looks at another month.
  const last = addDays(thisWeek, DAYS_AHEAD);
  const soon = useApiResource((token) => listPosts(token, thisWeek, last), [thisWeek]);
  const { data: posts, loading, error, refetch } = useApiResource(
    (token) => listPosts(token, weeks[0], addDays(weeks[weeks.length - 1], 6)),
    [month]
  );
  // The API always includes these groups, whatever the month.
  const stuck = soon.data?.filter((post) => post.publish_problem) ?? [];
  const waiting = soon.data?.filter((post) => post.status === "ready") ?? [];
  const ideas = soon.data?.filter((post) => !post.post_date && !post.evergreen) ?? [];
  const turns = soon.data && businesses ? turnsAhead(soon.data, businesses, today, last) : new Map<string, SocialBusiness>();
  const href = (query: string) => `${PLANNER_PATH}?${query}&view=calendar&month=${month}`;

  return (
    <div className="flex flex-col gap-8 max-w-[1100px]">
      <PlannerHeader month={month} view="calendar" newPostHref={href(`new=${today}`)}>
        Draft posts here, and Tessa approves them before anything goes up.{" "}
        {posting === "off"
          ? "The planner doesn't post by itself yet: once a post is approved, copy it into Instagram, Facebook or Planoly, then mark it posted."
          : "Once a post is approved, schedule it and it goes up by itself. Stories still go up by hand."}
        {posting === "practice" && " This is practice mode: nothing really goes to Instagram or Facebook."}
      </PlannerHeader>

      {soon.error && !soon.data && <LoadError message={soon.error} retry={soon.refetch} />}
      {soon.data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <WeekCard title="This week" monday={thisWeek} posts={soon.data} />
          <WeekCard title="Next week" monday={nextWeek} posts={soon.data} />
        </div>
      )}

      {stuck.length > 0 && (
        <section className="flex flex-col gap-3 rounded-[16px] border-2 border-[#e0a63a] p-4">
          <div>
            <h3 className={sectionTitle}>
              Didn&apos;t go up <span className="text-[#7a6a4d]">({stuck.length})</span>
            </h3>
            <p className="font-body text-[13px] text-[#596155]">Open one to see why, and try again.</p>
          </div>
          <PostList posts={stuck} href={href} />
        </section>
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
            <Link href={plannerHref(addMonths(month, -1), "calendar")} scroll={false} className={linkClass}>
              ← {formatMonth(addMonths(month, -1)).split(" ")[0]}
            </Link>
            {month !== today.slice(0, 7) && (
              <Link href={plannerHref(today.slice(0, 7), "calendar")} scroll={false} className={linkClass}>
                Today
              </Link>
            )}
            <Link href={plannerHref(addMonths(month, 1), "calendar")} scroll={false} className={linkClass}>
              {formatMonth(addMonths(month, 1)).split(" ")[0]} →
            </Link>
          </nav>
        </div>
        {error && <LoadError message={error} retry={refetch} />}
        {!posts && loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
        {posts && <Month month={month} weeks={weeks} posts={posts} today={today} turns={turns} href={href} />}
      </section>

      <UpNext
        businesses={businesses}
        error={businessesError}
        today={today}
        turns={turns}
        href={href}
        onRecorded={() => {
          reloadBusinesses();
          soon.refetch();
          refetch();
        }}
      />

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
          <Thumb url={coverOf(post) ?? undefined} size={64} />
          <div className="min-w-0 flex flex-col gap-1">
            <Link href={href(`post=${post.id}`)} className="font-display font-bold text-[15px] text-[#423926] after:absolute after:inset-0 hover:underline">
              {post.title}
            </Link>
            <span className="font-body text-[13px] text-[#596155]">
              {[post.post_date && `${formatDay(post.post_date)}, ${timeLabel(post)}`, formatLabel(post), post.created_by && `by ${post.created_by}`]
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

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The whole month on one page. On a phone the days shrink to numbers and dots, with the posts listed below. */
function Month({
  month,
  weeks,
  posts,
  today,
  turns,
  href,
}: {
  month: string;
  weeks: string[];
  posts: SocialPost[];
  today: string;
  turns: Map<string, SocialBusiness>;
  href: (query: string) => string;
}) {
  const columns = "grid grid-cols-7 md:grid-cols-[repeat(7,minmax(0,1fr))_104px]";
  const days = weeks.flatMap(weekDays);
  const on = (day: string) => posts.filter((post) => post.post_date === day);
  const listed = days.filter((day) => day.startsWith(month) && (on(day).length > 0 || suggestedSlot(day, posts, today)));
  return (
    <>
      <div className="bg-white border border-[#dbe0d9] rounded-[12px] overflow-hidden">
        <div aria-hidden="true" className={`${columns} bg-[#f4f3ee] font-display font-bold text-[12px] text-[#423926] text-center`}>
          {WEEKDAYS.map((name) => (
            <span key={name} className="py-2">
              {name}
            </span>
          ))}
          <span className="hidden md:block py-2">Features</span>
        </div>
        {weeks.map((monday) => {
          const count = featuredIn(posts, monday).length;
          const met = count >= FEATURES_PER_WEEK;
          const over = addDays(monday, 6) < today;
          return (
            <ul key={monday} aria-label={`Week of ${formatWeek(monday)}`} className={columns}>
              {weekDays(monday).map((day) => {
                const planned = on(day);
                const slot = suggestedSlot(day, posts, today);
                const isToday = day === today;
                return (
                  <li
                    key={day}
                    className={`relative flex flex-col gap-1 min-w-0 min-h-[52px] md:min-h-[108px] p-1 border-t border-r border-[#dbe0d9] ${
                      isToday ? "bg-[#faf6e9]" : day.startsWith(month) ? "" : "bg-[#f4f3ee]/60"
                    }`}
                  >
                    <div className="flex items-center justify-center md:justify-between">
                      <span
                        className={`w-6 h-6 flex items-center justify-center rounded-full font-body text-[12px] ${
                          isToday ? "bg-[#2c4a34] font-bold text-white" : day.startsWith(month) ? "text-[#423926]" : "text-[#7a6a4d]"
                        }`}
                      >
                        <span aria-hidden="true">{Number(day.slice(8))}</span>
                        <span className="sr-only">
                          {formatLongDay(day)}
                          {isToday && " (today)"}
                        </span>
                      </span>
                      {day >= today && (
                        <Link
                          href={href(`new=${day}`)}
                          aria-label={`Plan a post for ${formatLongDay(day)}`}
                          // On a phone the whole day opens a new post, unless it has one: that's in the list below.
                          className={`${planned.length > 0 ? "hidden md:flex" : "absolute inset-0 md:static flex text-transparent md:text-[#2c4a34]"} md:w-6 md:h-6 items-center justify-center rounded-full font-body text-[16px] leading-none text-[#2c4a34] hover:bg-[#e8ebe6]/60`}
                        >
                          +
                        </Link>
                      )}
                    </div>
                    <div aria-hidden="true" className="md:hidden flex justify-center gap-[3px]">
                      {planned.map((post) => (
                        <span key={post.id} className={`w-[7px] h-[7px] rounded-full ${DOT_COLORS[post.status]}`} />
                      ))}
                      {slot && <span className="w-[7px] h-[7px] rounded-full border border-dashed border-[#7a6a4d]" />}
                    </div>
                    <div className="hidden md:flex flex-col gap-1">
                      {planned.map((post) => (
                        <CalendarPost key={post.id} post={post} late={day < today && post.status !== "posted"} href={href(`post=${post.id}`)} />
                      ))}
                      {slot && <OpenSlot day={day} slot={slot} business={turns.get(day)} href={href} />}
                    </div>
                  </li>
                );
              })}
              <li className="hidden md:flex items-center justify-center border-t border-[#dbe0d9] p-1">
                <span className={`rounded-full px-2 py-[2px] font-body text-[11px] whitespace-nowrap ${met ? "bg-[#2c4a34] text-white" : over ? "text-[#596155]" : "bg-[#f9dca4] text-[#423926]"}`}>
                  {count > FEATURES_PER_WEEK ? count : `${count} of ${FEATURES_PER_WEEK}`}
                </span>
              </li>
            </ul>
          );
        })}
      </div>
      <ul aria-label={`Posts in ${formatMonth(month)}`} className="md:hidden flex flex-col gap-3">
        {listed.map((day) => {
          const slot = suggestedSlot(day, posts, today);
          return (
            <li key={day} className="flex flex-col gap-1">
              <span className="font-body font-semibold text-[13px] text-[#423926]">{formatDay(day)}</span>
              {on(day).map((post) => (
                <CalendarPost key={post.id} post={post} late={day < today && post.status !== "posted"} href={href(`post=${post.id}`)} />
              ))}
              {slot && <OpenSlot day={day} slot={slot} business={turns.get(day)} href={href} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const DOT_COLORS: Record<PostStatus, string> = {
  draft: "bg-[#b7a78c]",
  ready: "bg-[#e0a63a]",
  approved: "bg-[#7f9a72]",
  scheduled: "bg-[#5d7a55]",
  posted: "bg-[#2c4a34]",
};

function CalendarPost({ post, late, href }: { post: SocialPost; late: boolean; href: string }) {
  return (
    <Link href={href} className={`flex md:flex-col gap-2 md:gap-1 rounded-[8px] p-2 hover:ring-1 hover:ring-[#2c4a34] ${STATUS_COLORS[post.status]}`}>
      <span className="font-body text-[12px] font-semibold leading-tight break-words line-clamp-3">{post.business?.name.trim() ?? post.title}</span>
      <span className="font-body text-[11px] leading-tight">
        {timeLabel(post)}
        <span className="block">{post.business && post.format !== "reel" && post.format !== "story" ? KIND_LABELS[post.kind] : formatLabel(post)}</span>
      </span>
      <span className="font-body text-[11px] font-semibold leading-tight ml-auto md:ml-0 whitespace-nowrap md:whitespace-normal">
        {post.publish_problem ? "Didn't go up" : late ? "Not marked posted" : post.status === "draft" && post.review_note ? "Changes asked" : STATUS_LABELS[post.status]}
      </span>
    </Link>
  );
}

/** An open spot in the standard week. A business feature already names whoever is due next. */
function OpenSlot({ day, slot, business, href }: { day: string; slot: Slot; business: SocialBusiness | undefined; href: (query: string) => string }) {
  const label = business ? `${slot.label}: ${business.name.trim()}` : slot.label;
  return (
    <Link
      href={href(slotQuery(day, slot, business))}
      aria-label={`Plan this: ${label}, ${formatLongDay(day)} at ${formatTime12h(slot.time)}`}
      className="rounded-[8px] border border-dashed border-[#b7a78c] p-2 font-body text-[12px] leading-tight text-[#7a6a4d] hover:border-[#2c4a34] hover:text-[#2c4a34]"
    >
      {business && <span className="block font-semibold break-words line-clamp-2">{business.name.trim()}</span>}
      <span className={business ? "block text-[11px]" : ""}>{slot.label}</span>
      <span className="block text-[11px]">{formatTime12h(slot.time)}</span>
    </Link>
  );
}

const slotQuery = (day: string, slot: Slot, business: SocialBusiness | undefined) =>
  `new=${day}&kind=${slot.kind}&format=${slot.format}&time=${slot.time}${business ? `&business=${business.id}` : ""}`;

/** Premium members in turn order, so everyone gets the same number of features. */
function UpNext({
  businesses,
  error,
  today,
  turns,
  href,
  onRecorded,
}: {
  businesses: SocialBusiness[] | null;
  error: string | null;
  today: string;
  turns: Map<string, SocialBusiness>;
  href: (query: string) => string;
  onRecorded: () => void;
}) {
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState<number | null>(null);
  const premium = businesses?.filter((business) => business.premium) ?? [];
  const planned = premium.filter((business) => (business.last_featured ?? "") >= today);
  const due = premium.filter((business) => !planned.includes(business));
  const dayOf = new Map([...turns].map(([day, business]) => [business.id, day]));
  const counts = premium.map(({ features }) => features);
  const shown = all ? due : due.slice(0, UP_NEXT_SHOWN);

  const row = (business: SocialBusiness, place: number | null) => {
    const day = dayOf.get(business.id);
    const slot = day && standardSlot(day);
    return (
      <li key={business.id} className={`bg-white border rounded-[12px] p-3 flex flex-col gap-3 ${place === 1 ? "border-2 border-[#2c4a34]" : "border-[#dbe0d9]"}`}>
        <div className="flex flex-wrap items-center gap-3">
          {place && <span className="w-7 text-center font-display font-bold text-[16px] text-[#2c4a34]">{place}</span>}
          <Thumb url={business.photos.find((photo) => photo.type === "listing")?.url ?? business.photos[0]?.url} size={48} />
          <div className="flex-1 min-w-[160px] flex flex-col">
            <span className="font-display font-bold text-[15px] text-[#423926]">{business.name}</span>
            <span className="font-body text-[13px] text-[#596155]">{turnsSoFar(business)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-body text-[13px]">
            <button type="button" onClick={() => setAdding(adding === business.id ? null : business.id)} aria-expanded={adding === business.id} aria-label={`Add a past feature for ${business.name.trim()}`} className={`${linkClass} cursor-pointer`}>
              Add a past one
            </button>
            {(business.last_featured ?? "") < today && (
              <Link
                href={href(day && slot ? slotQuery(day, slot, business) : `new=idea&business=${business.id}`)}
                aria-label={`Plan a feature for ${business.name.trim()}${day ? ` on ${formatLongDay(day)}` : ""}`}
                className={place === 1 ? primaryButton : secondaryButton}
              >
                {day ? `Plan for ${formatDay(day)}` : "Plan"}
              </Link>
            )}
          </div>
        </div>
        {adding === business.id && (
          <PastFeature
            business={business}
            today={today}
            onDone={() => {
              setAdding(null);
              onRecorded();
            }}
          />
        )}
      </li>
    );
  };

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className={sectionTitle}>Who&apos;s up next</h3>
        <p className="font-body text-[14px] text-[#596155]">
          Premium members take turns. Whoever has had the fewest features in the past year goes first, then whoever has waited
          longest, and nobody comes up twice in a row. If someone was featured on Instagram before we had this planner, add it
          so the turns stay fair.
        </p>
        {premium.length > 0 && (
          <p className="font-body font-semibold text-[14px] text-[#423926]">
            {Math.min(...counts) === Math.max(...counts)
              ? `All ${premium.length} Premium members have had ${counts[0]} in the past year.`
              : `The ${premium.length} Premium members have had between ${Math.min(...counts)} and ${Math.max(...counts)} each in the past year.`}
          </p>
        )}
      </div>
      {error && !businesses && <p className="font-body text-[14px] text-red-600">{error}</p>}
      <ol className="flex flex-col gap-2">{shown.map((business, i) => row(business, i + 1))}</ol>
      {due.length > UP_NEXT_SHOWN && (
        <button type="button" onClick={() => setAll((value) => !value)} className={`${linkClass} font-body text-[14px] self-start cursor-pointer`}>
          {all ? "Show fewer" : `Show all ${due.length} in line`}
        </button>
      )}
      {planned.length > 0 && <Group title={`Already planned (${planned.length})`}>{planned.map((business) => row(business, null))}</Group>}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="flex flex-col gap-2">
      <summary className="cursor-pointer font-body font-semibold text-[14px] text-[#2c4a34]">{title}</summary>
      <ul className="flex flex-col gap-2 pt-2">{children}</ul>
    </details>
  );
}

const PAST_FIELDS = { post_date: "Day it went up", format: "Format", posted_url: "Link to the post (optional)" };

/** Records a feature that's already on Instagram. */
function PastFeature({ business, today, onDone }: { business: SocialBusiness; today: string; onDone: () => void }) {
  const token = useToken();
  const toast = useToast();
  const form = useFormSubmit({ idPrefix: "past-", fields: PAST_FIELDS });
  const [day, setDay] = useState("");
  const [format, setFormat] = useState<PostFormat>("carousel");
  const [url, setUrl] = useState("");

  function save() {
    void form.run(async () => {
      if (!token) return;
      await recordPastFeature(token, { business_id: business.id, post_date: day, format, posted_url: url.trim() || null });
      toast.success(`Counted for ${business.name.trim()}.`);
      onDone();
    });
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-3 border-t border-[#dbe0d9] pt-3"
    >
      <ErrorSummary {...form.summary} />
      <div className="flex flex-wrap items-start gap-3">
        <FormField label={PAST_FIELDS.post_date} type="date" max={today} {...form.field("post_date")} value={day} onChange={(e) => setDay(e.target.value)} />
        <FormField as="select" label={PAST_FIELDS.format} {...form.field("format")} value={format} onChange={(e) => setFormat(e.target.value as PostFormat)}>
          {(["carousel", "reel"] as const).map((value) => (
            <option key={value} value={value}>
              {FORMAT_LABELS[value]}
            </option>
          ))}
        </FormField>
        <FormField
          label={PAST_FIELDS.posted_url}
          type="url"
          placeholder="https://www.instagram.com/p/…"
          {...form.field("posted_url")}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full sm:w-[300px]"
        />
      </div>
      <button type="submit" disabled={form.submitting} className={`${primaryButton} self-start`}>
        Add it
      </button>
    </form>
  );
}
