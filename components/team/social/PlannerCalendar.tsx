"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import Banner from "@/components/admin/look/Banner";
import { Cover, Label, Meter } from "@/components/admin/look/cards";
import { bannerPanel, bannerText, dashedCard, lookText, lookTitle, TONES, whiteCard, type Tone } from "@/components/admin/look/styles";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useAuth, useToken } from "@/lib/auth";
import { formatTime12h } from "@/lib/hours";
import { cardName, monthSundays, STRANDS, strandOf } from "@/lib/team/campaigns";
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
  recordPastFeature,
  standardSlot,
  STATUS_LABELS,
  suggestedSlot,
  sundayOf,
  todayInReno,
  turnsAhead,
  weekDays,
  type PostFormat,
  type PostingMode,
  type Slot,
  type SocialBusiness,
  type SocialPost,
} from "@/lib/team/socialPlanner";
import { linkClass, LoadError, PLANNER_PATH, PlannerHeader, plannerHref, primaryButton, secondaryButton, Thumb, timeLabel, turnsSoFar } from "./shared";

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
  const thisWeek = sundayOf(today);
  const nextWeek = addDays(thisWeek, 7);
  const weeks = monthSundays(month);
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
    <div className="flex flex-col gap-11">
      <div className="flex flex-col gap-6">
        <PlannerHeader month={month} view="calendar" newPostHref={href(`new=${today}`)} />
        <Banner eyebrow="Our goal every week" title="Two Businesses, Every Week" script="Everybody gets a turn." photos={["/membership/radish-hotel-customers.jpg"]} compact>
          <p className={bannerText}>
            Draft posts here, and Tessa approves them before anything goes up.{" "}
            {posting === "off"
              ? "The planner doesn't post by itself yet: once a post is approved, copy it into Instagram, Facebook or Planoly, then mark it posted."
              : "Once a post is approved, schedule it and it goes up by itself. Stories still go up by hand."}
            {posting === "practice" && " This is practice mode: nothing really goes to Instagram or Facebook."}
          </p>
          {soon.data && (
            <ul className={`${bannerPanel} sm:grid sm:grid-cols-2 sm:gap-7`}>
              <WeekGoal title="This week" first={thisWeek} posts={soon.data} />
              <WeekGoal title="Next week" first={nextWeek} posts={soon.data} />
            </ul>
          )}
        </Banner>
      </div>
      {soon.error && !soon.data && <LoadError message={soon.error} retry={soon.refetch} />}

      {stuck.length > 0 && (
        <section className="flex flex-col gap-3 rounded-[20px] bg-[#fdf3da] p-5 sm:p-6">
          <div>
            <h3 className={lookTitle}>
              Didn&apos;t Go Up ({stuck.length})
            </h3>
            <p className={lookText}>Open one to see why, and try again.</p>
          </div>
          <PostList posts={stuck} href={href} />
        </section>
      )}

      {waiting.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className={lookTitle}>
              Ready for Tessa ({waiting.length})
            </h3>
            <p className={lookText}>
              {isAdmin ? "Open one to read it, then approve it or ask for changes." : "Waiting for Tessa to approve."}
            </p>
          </div>
          <PostList posts={waiting} href={href} />
        </section>
      )}

      <section className="flex flex-col gap-4" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className={lookTitle}>{formatMonth(month)}</h3>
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
          <h3 className={lookTitle}>Ideas With No Day Yet</h3>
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

function WeekGoal({ title, first, posts }: { title: string; first: string; posts: SocialPost[] }) {
  const featured = featuredIn(posts, first);
  const missing = FEATURES_PER_WEEK - featured.length;
  const names = featured.map(({ name }) => name.trim()).join(", ");
  return (
    <li className="flex flex-col gap-2">
      <h3 className="font-body font-semibold text-[16px]">
        {title}, {formatWeek(first)}
      </h3>
      <Meter target={FEATURES_PER_WEEK} count={featured.length} text={`${featureCount(featured.length)} featured`} note={[names && `${names}.`, missing > 0 ? `${missing} more to plan.` : "We did it!"].filter(Boolean).join(" ")} />
    </li>
  );
}

function PostList({ posts, href }: { posts: SocialPost[]; href: (query: string) => string }) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {posts.map((post) => (
        <li key={post.id} className={`${whiteCard} relative flex gap-4 p-4 transition-colors hover:border-[#2c4a34]`}>
          <Thumb url={coverOf(post) ?? undefined} size={84} />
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

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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
  const columns = "grid grid-cols-7 gap-1 md:gap-2 md:grid-cols-[repeat(7,minmax(0,1fr))_92px]";
  const days = weeks.flatMap(weekDays);
  const on = (day: string) => posts.filter((post) => post.post_date === day);
  const listed = days.filter((day) => day.startsWith(month) && (on(day).length > 0 || suggestedSlot(day, posts, today)));
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {(["campaign", "spotlight", "evergreen"] as const).map((strand) => (
          <Label key={strand} tone={STRANDS[strand].tone}>
            {STRANDS[strand].label}
          </Label>
        ))}
        <span className={lookText}>Dashed boxes are suggestions. Tap one to start that post.</span>
      </div>
      <div className="flex flex-col gap-1 md:gap-2">
        <div aria-hidden="true" className={`${columns} text-center font-body font-semibold text-[15px] text-[#253022]`}>
          {WEEKDAYS.map((name) => (
            <span key={name} className="truncate">
              {name.slice(0, 3)}
              <span className="hidden xl:inline">{name.slice(3)}</span>
            </span>
          ))}
          <span className="hidden md:block">Features</span>
        </div>
        {weeks.map((first) => {
          const count = featuredIn(posts, first).length;
          const over = addDays(first, 6) < today;
          return (
            <ul key={first} aria-label={`Week of ${formatWeek(first)}`} className={columns}>
              {weekDays(first).map((day) => {
                const planned = on(day);
                const slot = suggestedSlot(day, posts, today);
                const isToday = day === today;
                const inMonth = day.startsWith(month);
                return (
                  <li key={day} className={`relative flex min-h-[52px] min-w-0 flex-col gap-2 rounded-[10px] p-1 md:min-h-[150px] md:rounded-[16px] md:p-2 ${isToday ? "bg-[#e3ecdc]" : inMonth ? "bg-white" : "bg-[#f4f0e6]/60"}`}>
                    <div className="flex items-center justify-center md:justify-between">
                      <span className={`flex h-[30px] min-w-[30px] items-center justify-center rounded-[9px] px-1 font-body font-bold text-[16px] ${isToday ? "bg-[#2c4a34] text-white" : inMonth ? "text-[#253022]" : "text-[#7a6a4d]"}`}>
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
                          className={`${planned.length > 0 ? "hidden md:flex" : "absolute inset-0 flex text-transparent md:static md:text-[#2c4a34]"} items-center justify-center rounded-full font-body text-[18px] leading-none text-[#2c4a34] hover:bg-[#e3ecdc] md:size-[30px]`}
                        >
                          +
                        </Link>
                      )}
                    </div>
                    <div aria-hidden="true" className="flex flex-wrap justify-center gap-[3px] md:hidden">
                      {planned.map((post) => (
                        <span key={post.id} className={`h-[8px] w-[8px] rounded-full ${DOT_COLORS[STRANDS[strandOf(post)].tone]}`} />
                      ))}
                      {slot && <span className="h-[8px] w-[8px] rounded-full border border-dashed border-[#7a6a4d]" />}
                    </div>
                    <div className="hidden flex-1 flex-col gap-2 md:flex">
                      {planned.map((post) => (
                        <CalendarPost key={post.id} post={post} late={day < today && post.status !== "posted"} href={href(`post=${post.id}`)} />
                      ))}
                      {slot && <OpenSlot day={day} slot={slot} business={turns.get(day)} href={href} />}
                    </div>
                  </li>
                );
              })}
              <li className="hidden items-center justify-center md:flex">
                <span className={`rounded-full px-3 py-[2px] font-body font-semibold text-[13px] whitespace-nowrap ${count >= FEATURES_PER_WEEK ? "bg-[#2c4a34] text-white" : over ? "text-[#596155]" : "bg-[#f3d9a4] text-[#423926]"}`}>
                  {count > FEATURES_PER_WEEK ? count : `${count} of ${FEATURES_PER_WEEK}`}
                </span>
              </li>
            </ul>
          );
        })}
      </div>
      <ul aria-label={`Posts in ${formatMonth(month)}`} className="flex flex-col gap-4 md:hidden">
        {listed.map((day) => {
          const slot = suggestedSlot(day, posts, today);
          return (
            <li key={day} className="flex flex-col gap-2">
              <span className="font-body font-bold text-[16px] text-[#253022]">{formatDay(day)}</span>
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

const DOT_COLORS: Record<Tone, string> = { rust: "bg-[#a8552f]", gold: "bg-[#e0a63a]", green: "bg-[#7f9a72]", plain: "bg-[#b7a78c]" };

/** A post on its day: its picture, its name in the color of what it's for, and where it's at. On a phone it's one row. */
function CalendarPost({ post, late, href }: { post: SocialPost; late: boolean; href: string }) {
  const tone = TONES[STRANDS[strandOf(post)].tone];
  const cover = coverOf(post);
  const problem = post.publish_problem ? "Didn't go up" : late ? "Not marked posted" : post.status === "draft" && post.review_note ? "Changes asked" : null;
  return (
    <Link href={href} className={`flex overflow-hidden rounded-[12px] ${tone.soft} hover:ring-2 hover:ring-[#2c4a34] md:flex-col`}>
      {cover && (
        <span className="relative block w-[84px] flex-shrink-0 md:h-[calc(76px*var(--bigger))] md:w-auto">
          <Cover url={cover} sizes="(min-width: 768px) 14vw, 84px" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`line-clamp-2 break-words px-2 py-1 font-body font-semibold text-[13px] leading-tight ${tone.label}`}>{post.business?.name.trim() ?? cardName(post)}</span>
        <span className="px-2 py-1 font-body text-[11px] leading-snug text-[#423926]">
          {timeLabel(post)}
          <span className="block">{post.business && post.format !== "reel" && post.format !== "story" ? KIND_LABELS[post.kind] : formatLabel(post).replace(/ \(.*\)/, "")}</span>
          <span className={`block font-semibold ${problem ? "text-[#a8552f]" : ""}`}>{problem ?? STATUS_LABELS[post.status]}</span>
        </span>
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
      className={`${dashedCard} flex-1 rounded-[12px]! p-2 font-body text-[12px] leading-snug text-[#596155] hover:text-[#2c4a34]`}
    >
      {business && <span className="line-clamp-2 break-words font-semibold text-[#253022]">{business.name.trim()}</span>}
      <span className={business ? "block text-[11px]" : "block font-semibold text-[#253022]"}>{slot.label}</span>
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
      <li key={business.id} className={`flex flex-col gap-3 rounded-[18px] p-4 ${place === 1 ? "bg-[#fdf3da]" : "border border-[#ece5d6] bg-white"}`}>
        <div className="flex flex-wrap items-center gap-3">
          {place && <span className="w-9 text-center font-body font-bold text-[22px] text-[#2c4a34]">{place}</span>}
          <Thumb url={business.photos.find((photo) => photo.type === "listing")?.url ?? business.photos[0]?.url} size={76} />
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
        <h3 className={lookTitle}>Who&apos;s Up Next</h3>
        <p className={lookText}>
          Premium members take turns, and whoever has had the fewest features goes first. If someone was featured on Instagram
          before we had this planner, add it so the turns stay fair.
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
      <ol className="grid grid-cols-1 gap-3 2xl:grid-cols-2">{shown.map((business, i) => row(business, i + 1))}</ol>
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
      <ul className="grid grid-cols-1 gap-3 pt-3 2xl:grid-cols-2">{children}</ul>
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
